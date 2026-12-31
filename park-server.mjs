import {stations, inSky, allowed, spawn, near} from './public/park.js';

export function syncPark(room, i, data, now=Date.now()) {
  const park=room.park ??= {people:[spawn(0),spawn(1)], trip:null};
  if(now>=room.midnight&&now<room.midnight+stations.show.duration){
    park.trip={id:'show',start:room.midnight};
    park.people.forEach(p=>p.ready=null);
  }
  const other=park.people[1-i], me=park.people[i];
  // Continue circling while the cabin is occupied. Ignore exits from older rides.
  if(park.trip?.id==='wheel'){
    const expired=now-Math.max(me.seen,other.seen)>stations.wheel.duration;
    if(expired || (data.action==='exit' && data.tripStart===park.trip.start))park.trip=null;
  }else if(park.trip && park.trip.start+stations[park.trip.id].duration<=now)park.trip=null;
  if(now-other.seen>4500) other.ready=null;
  if(!park.trip){
    const air=inSky(data.x,data.z,data.height);
    if((air||allowed(data.x,data.z))&&Number.isFinite(data.yaw)){
      me.height=air?data.height:0;
      Object.assign(me,{x:data.x,z:data.z,yaw:data.yaw%(Math.PI*2)});
    }
    if(data.action==='cancel'||!near(me,me.ready)) me.ready=null;
    if(near(me,data.action)) me.ready=data.action;
    if(me.ready && me.ready===other.ready){
      park.trip={id:me.ready,start:now+1200};
      me.ready=other.ready=null;
    }
  }
  me.lean=Number.isFinite(data.lean)?Math.max(-1,Math.min(1,data.lean)):0; me.seen=now;
  return {people:park.people,trip:park.trip,serverTime:now,player:i,joined:room.tokens.length===2,midnight:room.midnight};
}
