export const stations = {
  wheel: {x:-22,z:-6, title:'星河摩天轮', duration:32000},
  train: {x:-2.8,z:0, title:'雪山列车', duration:34000},
  show: {x:-11,z:6, title:'极光烟花', duration:13000}
};
export const spawn = i => ({x:-15.6+i*3.38,z:15, height:0, yaw:0,ready:null,seen:0});
export const near = (p,id) => !p.height && Object.hasOwn(stations,id) && Math.hypot(p.x-stations[id].x,p.z-stations[id].z)<2.65;
export function allowed(x,z){
  return Number.isFinite(x)&&Number.isFinite(z)&&x>=-30&&x<=-1.86&&z>=-7.4&&z<=18.4
    && !(x< -25 && z>-4 && z<11)
    && !(x> -8 && z>8 && z<16)
    && Math.hypot(x+15,z+2)>2.1;
}

export function inSky(x,z,height){
  return Number.isFinite(x)&&Number.isFinite(z)&&Number.isFinite(height)&&
    Math.abs(x)<=76&&z>=-110&&z<=76&&height>0&&height<=54;
}
