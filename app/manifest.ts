import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest{
 return {id:'/',name:'RAHY Perú',short_name:'RAHY',description:'Calzado RAHY y gestión de pedidos',lang:'es-PE',start_url:'/',scope:'/',display:'standalone',background_color:'#ffffff',theme_color:'#075ebc',icons:[{src:'/rahy-favicon.png',sizes:'1254x1254',type:'image/png',purpose:'any'},{src:'/favicon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}],shortcuts:[{name:'Pedidos del equipo',url:'/admin-pedidos'},{name:'Pedidos en el celular',url:'/admin-pedidos/movil'}]};
}
