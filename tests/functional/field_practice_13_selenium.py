"""Semana 13: Selenium y axe-core sobre RAHY local con APIs simuladas, nunca producción."""
import argparse
import base64
import http.client
import json
import os
from pathlib import Path
import threading
import time
from datetime import datetime, timezone
from email.parser import BytesParser
from email.policy import default
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

ROOT=Path(__file__).resolve().parents[2]
DATA=ROOT/'docs/trabajo-de-campo/semana-8/datos'
OUT=ROOT/'tests/semana-13/evidencias'
FIXTURE=json.loads((Path(__file__).with_name('semana13_escenario.json')).read_text())


def main():
 global OUT
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--app-port',type=int,default=3108)
 parser.add_argument('--fixture-port',type=int,default=3109)
 parser.add_argument('--chrome-binary',default=os.environ.get('CHROME_BINARY'))
 parser.add_argument('--output',default=str(OUT))
 parser.add_argument('--axe',required=True,help='Ruta al axe.min.js de axe-core 4.14.0')
 args=parser.parse_args()
 OUT=Path(args.output).resolve()
 axe_source=Path(args.axe).read_text()
 audits=[]; inclusion=[]
 OUT.mkdir(parents=True,exist_ok=True)
 png=DATA/'COMPROBANTE_FICTICIO.png'
 png.write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5p8AAAAASUVORK5CYII='))
 events=[];submissions=[];checks=[];driver=None
 inventory_stock=[5]
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*_):pass
  def json_response(self,status,data):
   body=json.dumps(data,ensure_ascii=False).encode();self.send_response(status)
   self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  def do_GET(self):
   path=urlsplit(self.path).path
   if path.startswith('/api/'):
    events.append({'method':'GET','path':path})
    if path=='/api/catalog':return self.json_response(200,{'products':[FIXTURE['producto']],'settings':[]})
    if path=='/api/inventory':return self.json_response(200,{'inventory':[{'product_id':1000000,'color':'Negro','size':40,'stock':inventory_stock[0]}]})
    if path=='/api/customer/me':return self.json_response(200,{'customer':{'name':FIXTURE['cliente']['fullName'],'email':FIXTURE['cliente']['email']}})
    return self.json_response(501,{'error':'API no prevista por el escenario local'})
   # Forward only the static storefront and its assets; never an administrative page.
   if path!='/' and not path.startswith(('/_next/','/catalog/','/portada-','/favicon','/manifest','/icons/','/icon','/rahy-')):
    return self.json_response(404,{'error':'Ruta fuera del escenario'})
   conn=http.client.HTTPConnection('127.0.0.1',args.app_port,timeout=45)
   try:
    conn.request('GET',self.path,headers={'Host':f'127.0.0.1:{args.app_port}'})
    response=conn.getresponse();body=response.read();self.send_response(response.status)
    for key,value in response.getheaders():
     if key.lower() not in ('transfer-encoding','connection','content-length','content-encoding'):self.send_header(key,value)
    self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
   finally:conn.close()
  def do_POST(self):
   path=urlsplit(self.path).path
   events.append({'method':'POST','path':path})
   if path=='/api/presence':
    self.rfile.read(int(self.headers.get('Content-Length','0')));return self.json_response(200,{'ok':True})
   if path!='/api/orders':return self.json_response(501,{'error':'Operación no prevista'})
   size=int(self.headers.get('Content-Length','0'))
   if size>6*1024*1024:return self.json_response(413,{'error':'Archivo excesivo'})
   raw=self.rfile.read(size)
   message=BytesParser(policy=default).parsebytes(b'Content-Type: '+self.headers['Content-Type'].encode()+b'\r\nMIME-Version: 1.0\r\n\r\n'+raw)
   fields={};proof=None
   for part in message.iter_parts():
    name=part.get_param('name',header='content-disposition');value=part.get_payload(decode=True)
    if name=='yapeProof':proof={'name':part.get_filename(),'bytes':len(value),'mime':part.get_content_type()}
    else:fields[name]=value.decode()
   items=json.loads(fields.get('items','[]'))
   captured={'fields':fields,'items':items,'proof':proof}
   submissions.append(captured)
   valid=len(items)==1 and items[0]['productId']==1000000 and items[0]['size']==40 and items[0]['quantity']==2 and items[0]['price']==100
   valid=valid and all(fields.get(key)==value for key,value in FIXTURE['cliente'].items() if key!='email')
   valid=valid and proof is not None and proof['bytes']>0
   if not valid:return self.json_response(400,{'error':'El envío no coincide con los datos de prueba'})
   return self.json_response(201,{'orderCode':FIXTURE['codigoSimulado']})
 server=ThreadingHTTPServer(('127.0.0.1',args.fixture_port),Handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 started=datetime.now(timezone.utc).isoformat()
 result={'case':FIXTURE['caso'],'startedUTC':started,'scope':'Interfaz RAHY real; sesión catálogo inventario y confirmación de API simulados en localhost','steps':checks}
 def record(step,detail):
  checks.append({'step':step,'status':'APROBADO','observed':detail});print(f'APROBADO {step}: {detail}',flush=True)
 def screenshot(name):
  driver.save_screenshot(str(OUT/name))
 def audit(state):
  driver.execute_script(axe_source)
  data=driver.execute_async_script("""const done=arguments[arguments.length-1];
   axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
   .then(done).catch(error=>done({auditError:String(error)}));""")
  if 'auditError' in data:raise RuntimeError(data['auditError'])
  (OUT/f'axe_{state}.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
  audits.append({'state':state,'engine':data['testEngine'],'violatedRules':len(data['violations']),
   'affectedNodes':sum(len(v['nodes']) for v in data['violations']),'passedRules':len(data['passes']),
   'incompleteRules':len(data['incomplete']),'inapplicableRules':len(data['inapplicable']),
   'file':f'axe_{state}.json','status':'FALLIDO' if data['violations'] else 'APROBADO'})
  screenshot(f'auditoria_{state}.png')
 def include_case(id,expected,work):
  try:
   observed=work()
   inclusion.append({'id':id,'expected':expected,'status':'APROBADO','observed':observed})
  except Exception as error:
   inclusion.append({'id':id,'expected':expected,'status':'FALLIDO','observed':str(error)})

 try:
  options=webdriver.ChromeOptions()
  if args.chrome_binary:options.binary_location=args.chrome_binary
  for value in ['--headless=new','--window-size=1440,1100','--disable-background-networking','--disable-sync','--no-first-run']:
   options.add_argument(value)
  options.add_argument('--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE localhost, EXCLUDE 127.0.0.1')
  driver=webdriver.Chrome(options=options);driver.set_page_load_timeout(60);driver.set_script_timeout(90)
  result['browser']=driver.capabilities.get('browserName');result['browserVersion']=driver.capabilities.get('browserVersion')
  result['driverVersion']=driver.capabilities.get('chrome',{}).get('chromedriverVersion')
  wait=WebDriverWait(driver,35)
  driver.get(f'http://127.0.0.1:{args.fixture_port}/')
  wait.until(EC.presence_of_element_located((By.CSS_SELECTOR,'.storefrontBag')))
  wait.until(lambda d:d.execute_script('return document.readyState')=='complete')
  audit('01_inicio')
  def language():
   lang=driver.find_element(By.TAG_NAME,'html').get_attribute('lang')
   assert lang.startswith('es'),f'Idioma observado: {lang}'
   return {'lang':lang}
  include_case('S13-I01','Idioma español declarado en el documento',language)
  def keyboard():
   trace=[]
   for _ in range(40):
    driver.switch_to.active_element.send_keys(Keys.TAB)
    info=driver.execute_script("const e=document.activeElement;return {tag:e.tagName,label:e.getAttribute('aria-label')||e.innerText||'',bag:e.matches('.storefrontBag')}")
    trace.append(info)
    if info['bag']:
     driver.switch_to.active_element.send_keys(Keys.ENTER)
     wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'.cart.show')))
     screenshot('teclado_bolsa.png')
     return {'tabs':len(trace),'focusedControls':trace,'result':'Bolsa abierta con Tab y Enter'}
   raise AssertionError('La bolsa no se alcanzó con 40 pulsaciones Tab; recorrido conservado en foco_teclado.json')
  include_case('S13-I02','Alcanzar y abrir la bolsa con Tab y Enter',keyboard)
  driver.get(f'http://127.0.0.1:{args.fixture_port}/')
  driver.execute_cdp_cmd('Emulation.setDeviceMetricsOverride',{'width':320,'height':900,'deviceScaleFactor':1,'mobile':False})
  wait.until(EC.presence_of_element_located((By.CSS_SELECTOR,'.storefrontBag')))
  def reflow():
   dims=driver.execute_script('return {viewport:innerWidth,scroll:document.documentElement.scrollWidth}')
   assert dims['viewport']==320,f'Viewport inesperado: {dims}'
   assert dims['scroll']<=321,f'Desbordamiento horizontal: {dims}'
   return dims
  include_case('S13-I03','Sin desbordamiento horizontal global a 320 píxeles CSS',reflow)
  audit('02_inicio_320')
  driver.execute_cdp_cmd('Emulation.clearDeviceMetricsOverride',{})
  driver.get(f'http://127.0.0.1:{args.fixture_port}/?producto=1000000')
  add=wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR,'.detail .detailAdd')))
  assert 'CALZADO PRUEBA S13' in driver.find_element(By.CSS_SELECTOR,'.detail').text.upper()
  record('01','Detalle del producto ficticio visible en la interfaz real')
  audit('03_detalle')
  size=wait.until(EC.element_to_be_clickable((By.XPATH,"//div[contains(@class,'detail')]//div[@class='sizes']/button[normalize-space()='40']")))
  size.click();assert 'pick' in size.get_attribute('class');screenshot('01_talla_seleccionada.png')
  record('02','Talla 40 seleccionada')
  add.click();wait.until(EC.invisibility_of_element_located((By.CSS_SELECTOR,'.detail')))
  wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR,'.storefrontBag'))).click()
  wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'.cart.show')))
  assert 'Talla 40' in driver.find_element(By.CSS_SELECTOR,'.cart.show').text
  assert 'S/ 100.00' in driver.find_element(By.CSS_SELECTOR,'.cartTotal').text
  record('03','Bolsa con un par y total S/100.00')
  driver.find_element(By.CSS_SELECTOR,".cart.show button[aria-label='Sumar una unidad']").click()
  wait.until(lambda d:'S/ 200.00' in d.find_element(By.CSS_SELECTOR,'.cartTotal').text)
  assert driver.find_element(By.CSS_SELECTOR,'.cart.show .qty strong').text=='2'
  screenshot('02_bolsa_dos_pares.png');record('04','Cantidad 2 y total S/200.00')
  audit('04_bolsa')
  wait.until(EC.element_to_be_clickable((By.XPATH,"//aside[contains(@class,'show')]//button[contains(.,'CONTINUAR CON EL PEDIDO')]"))).click()
  wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'form.checkout')))
  for key,value in FIXTURE['cliente'].items():
   # El buscador de agencias se carga de forma diferida (dynamic, ssr:false): esperar a que exista.
   if key!='email':wait.until(EC.element_to_be_clickable((By.NAME,key))).send_keys(value)
  driver.find_element(By.CSS_SELECTOR,'.checkoutSubmit').click()
  assert driver.find_element(By.NAME,'yapeProof').get_property('validity')['valueMissing']
  assert len(submissions)==0
  record('05','Sin archivo obligatorio no se envía el formulario')
  driver.find_element(By.NAME,'yapeProof').send_keys(str(png.resolve()))
  wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'.proofUpload.hasPreview')))
  screenshot('03_formulario_completo.png');record('06','Datos ficticios completos y archivo de prueba seleccionado')
  audit('05_formulario')
  driver.find_element(By.CSS_SELECTOR,'.checkoutSubmit').click()
  wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'.orderSuccess')))
  wait.until(EC.text_to_be_present_in_element((By.CSS_SELECTOR,'.orderSuccess strong'),FIXTURE['codigoSimulado']))
  assert len(submissions)==1
  screenshot('04_confirmacion_simulada.png');record('07','Código de prueba mostrado tras respuesta simulada HTTP 201')
  audit('06_confirmacion')
  driver.find_element(By.XPATH,"//div[@class='orderSuccess']//button[contains(.,'FINALIZAR')]").click()
  wait.until(lambda d:d.find_element(By.CSS_SELECTOR,'.storefrontBag .cartCount').text=='0')
  driver.find_element(By.CSS_SELECTOR,'.storefrontBag').click()
  wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR,'.cart.show .empty')))
  assert 'Tu bolsa está vacía' in driver.find_element(By.CSS_SELECTOR,'.cart.show .empty').text
  screenshot('05_bolsa_vacia.png');record('08','La bolsa queda vacía al finalizar el recorrido')
  inventory_stock[0]=0
  driver.get(f'http://127.0.0.1:{args.fixture_port}/?producto=1000000')
  zero=wait.until(EC.presence_of_element_located((By.XPATH,"//div[contains(@class,'detail')]//div[@class='sizes']/button[normalize-space()='40']")))
  wait.until(lambda d: not zero.is_enabled())
  assert not zero.is_enabled()
  assert driver.find_element(By.CSS_SELECTOR,'.storefrontBag .cartCount').text=='0'
  screenshot('06_talla_agotada.png');record('09','CP09-13 talla 40 con stock cero deshabilitada y bolsa sin incremento')
  result['status']='APROBADO' 
 except Exception as error:
  result['status']='FALLIDO';result['error']=f'{type(error).__name__}: {error}'
  if driver:screenshot('error.png')
  raise
 finally:
  result['inclusion']=inclusion
  result['accessibility']=audits
  result['accessibilityStatus']='CON HALLAZGOS' if any(a['violatedRules'] for a in audits) else 'SIN VIOLACIONES DETECTADAS'
  result['finishedUTC']=datetime.now(timezone.utc).isoformat()
  (OUT/'resultado.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
  (OUT/'solicitudes_simuladas.json').write_text(json.dumps({'events':events,'orders':submissions},ensure_ascii=False,indent=2)+'\n')
  if driver:driver.quit()
  server.shutdown();server.server_close()

if __name__=='__main__':main()
