import test from 'node:test';
import assert from 'node:assert/strict';
import directory from '../lib/data/shalom-agencies.json' with {type:'json'};
import {searchAgencies,agencyValue,hasAgencyCoordinates,shalomAgencies} from '../lib/shalom-agencies.ts';
test('Chimbote finds agencies by location and preserves the official address',()=>{
 const results=searchAgencies('chimbote');
 assert.ok(results.length>=3);
 assert.ok(results.some(agency=>agency.name.includes('JOSE GALVEZ')));
 assert.ok(results.some(agency=>agency.name.includes('ENRIQUE MEIGGS')));
 assert.ok(results.every(agency=>agency.address&&hasAgencyCoordinates(agency)));
});
test('search accepts accents, mixed case and multiple terms across fields',()=>{
 assert.deepEqual(searchAgencies('JOSÉ GALVEZ chimbote'),searchAgencies('jose galvez CHIMBOTE'));
 assert.ok(searchAgencies('JOSÉ GALVEZ chimbote').length>0);
 assert.equal(searchAgencies('agencia-inexistente-xyz').length,0);
});
test('saved agency names can be searched again without ambiguity',()=>{
 for(const agency of shalomAgencies){
  const value=agencyValue(agency);
  assert.ok(value.length<=160);
  assert.ok(searchAgencies(value).some(result=>result.id===agency.id));
 }
 assert.equal(hasAgencyCoordinates({...shalomAgencies[0],latitude:0,longitude:0}),false);
});

test('national directory matches official coverage with unique destinations',()=>{
 assert.equal(new Set(shalomAgencies.map(agency=>agency.location.split(' / ')[0])).size,directory.coverage.departments);
 assert.ok(directory.coverage.departments>=24);
 assert.equal(shalomAgencies.length,directory.coverage.destinationAgencies);
 assert.equal(new Set(shalomAgencies.map(agency=>agency.id)).size,shalomAgencies.length);
 assert.ok(shalomAgencies.every(agency=>agency.name&&agency.address&&hasAgencyCoordinates(agency)));
});

test('refresh includes Peruvian international-service offices and excludes non-destinations or foreign locations',async()=>{
 const {buildShalomDirectory}=await import('../scripts/sync-shalom-agencies.mjs');
 const data=shalomAgencies.map(agency=>({ter_id:agency.id,lugar_over:agency.name,nombre:agency.location,direccion:agency.address,latitud:agency.latitude,longitud:agency.longitude,ter_categoria:agency.category,hora_atencion:agency.hours,departamento:agency.location.split(' / ')[0],destino:1,ter_internacional:0}));
 // Keep the fixture at 25 departments even when live offices temporarily stop receiving.
 data.push({...data[0],ter_id:999004,departamento:'UCAYALI'});
 data.push({...data[0],ter_id:999001,destino:0});
 data.push({...data[0],ter_id:999002,ter_internacional:1,departamento:'EXTRANJERO'});
 data.push({...data[0],ter_id:999003,ter_internacional:1});
 const directory=buildShalomDirectory({success:true,data},'2026-10-13');
 assert.deepEqual(new Set(directory.agencies.map(agency=>agency.id)),new Set([...shalomAgencies.map(agency=>agency.id),999003,999004]));
 assert.equal(directory.coverage.departments,25);
 assert.equal(directory.coverage.nonDestinationEntries,1);
 assert.equal(directory.coverage.outsidePeruEntries,1);
 assert.throws(()=>buildShalomDirectory({success:false,data:[]},'2026-10-13'));
 const duplicated=[...data,data[0]];
 assert.throws(()=>buildShalomDirectory({success:true,data:duplicated},'2026-10-13'));
});

test('major Peruvian offices with international services remain available for delivery',()=>{
 for(const query of ['AV PARRA 379','CAJAMARCA CO','AV ENRIQUE MEIGGS','CUSCO PARQUE INDUSTRIAL','SALAVERRY HUACHO CO']){
  assert.ok(searchAgencies(query).length>0,query);
 }
});

test('selected office details resolve exact saved values and never guess manual text',async()=>{
 const {agencyFromValue,agencyDirectionsUrl}=await import('../lib/shalom-agencies.ts');
 for(const agency of shalomAgencies){
  assert.equal(agencyFromValue(agencyValue(agency))?.id,agency.id);
  assert.equal(agencyFromValue(`${agency.name} · ${agency.address}`.slice(0,160))?.id,agency.id);
 }
 for(const value of ['', 'Trujillo', 'Shalom manual', 'WICHANZAO'])assert.equal(agencyFromValue(value),null);
 const agency=searchAgencies('HUARAZ INDEPENDENCIA')[0];
 assert.ok(agency);
 const url=new URL(agencyDirectionsUrl(agency));
 assert.equal(url.origin,'https://www.google.com');assert.equal(url.pathname,'/maps/dir/');
 assert.equal(url.searchParams.get('destination'),`${agency.latitude},${agency.longitude}`);
 const fallback=new URL(agencyDirectionsUrl({...agency,latitude:0,longitude:0}));
 assert.ok(fallback.searchParams.get('destination').includes(agency.address));
});
