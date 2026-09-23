// Heuristic only: low edge energy can also mean a plain surface, not just blur.
export function edgeVariance(rgba:Uint8ClampedArray,width:number,height:number):number {
 if(width<3||height<3)return 0;
 const gray=(x:number,y:number)=>{const i=(y*width+x)*4;return .299*rgba[i]+.587*rgba[i+1]+.114*rgba[i+2];};
 let sum=0,squares=0,count=0;
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const value=gray(x-1,y)+gray(x+1,y)+gray(x,y-1)+gray(x,y+1)-4*gray(x,y);
  sum+=value;squares+=value*value;count++;
 }
 return Math.max(0,squares/count-(sum/count)**2);
}
