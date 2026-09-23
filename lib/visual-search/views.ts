/** Normalized crops: whole photo plus overlapping details, without relying on a product name. */
export type PhotoArea='all'|'top'|'bottom'|'left'|'right'|'center';
export type PhotoBox=[number,number,number,number];
export function photoAreaBox(area:PhotoArea):PhotoBox{
 switch(area){
  case 'top':return [0,0,1,.55];
  case 'bottom':return [0,.45,1,1];
  case 'left':return [0,0,.55,1];
  case 'right':return [.45,0,1,1];
  case 'center':return [.15,.15,.85,.85];
  default:return [0,0,1,1];
 }
}
export function photoViews(width:number,height:number):PhotoBox[]{
 if(!(width>0&&height>0))throw new Error('Invalid photo dimensions');
 const whole:PhotoBox=[0,0,1,1];
 if(height/width>1.25){const span=Math.max(.45,Math.min(.75,width/height));return [whole,[0,0,1,span],[0,(1-span)/2,1,(1+span)/2],[0,1-span,1,1]];}
 if(width/height>1.25){const span=Math.max(.45,Math.min(.75,height/width));return [whole,[0,0,span,1],[(1-span)/2,0,(1+span)/2,1],[1-span,0,1,1]];}
 return [whole,[.1,.1,.9,.9]];
}
