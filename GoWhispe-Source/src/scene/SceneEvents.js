// One controller per game. No storage, listeners, or clocks owned by individual effects.
// built(id): called once when the surprise of a circuit has just been made, so that its shaders can be prepared.
export function sceneEvents(built){
  const modes={apex_gp:'normal',suzuka_gp:'normal',shadow:'normal',winter:'normal'};
  let current, city, running=false, picked=false, remaining=0, active=null;
  const made=new WeakSet();
  // slow: the scene comes up while driving, over its own time. Otherwise it is there at once.
  function show(on,slow=false){
    active=on?current:null;
    city?.event?.(on,slow);
    if(on && city && !made.has(city)){made.add(city);built?.(current)}
  }
  // A surprise that may come during the race is made before it, not in the middle of a bend.
  function rehearse(){if(modes[current]==='random' && city && !made.has(city)){city.event?.(true);city.event?.(false);made.add(city);built?.(current)}}
  function sync(){
    remaining=0;
    picked=false;
    show(modes[current]==='fixed');
    rehearse();
  }
  return {
    get active(){return active},
    get(id){return Object.hasOwn(modes,id)?modes[id]:'normal'},
    set(id,mode){
      if(!Object.hasOwn(modes,id))return;
      modes[id]=['random','fixed'].includes(mode)?mode:'normal';
      if(current===id)sync();
    },
    enter(id,next){
      show(false);current=id;city=next;running=false;sync();
    },
    reset(){running=false;sync()},
    prepare(){sync();picked=modes[current]==='random' && Math.random()<.2},
    start(){running=true;if(picked){show(true,true);remaining=city?.lasting?0:24}picked=false},
    // From the drone: true or false looks at one of the two, null goes back to what is set.
    preview(on){if(on===null)sync();else{remaining=0;show(on)}},
    tick(dt){if(running && remaining>0 && (remaining-=dt)<=0)show(false)}
  };
}
