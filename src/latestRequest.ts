// Track request ownership independently of React render timing.
export function createLatestRequest(){
 let active:AbortController|undefined;
 return {
   start(){
     active?.abort();
     const controller=new AbortController();
     active=controller;
     return controller;
   },
   isCurrent(controller:AbortController){return active===controller&&!controller.signal.aborted},
   invalidate(){
     const previous=active;
     active=undefined;
     previous?.abort();
   },
   finish(controller:AbortController){
     if(active!==controller)return false;
     active=undefined;
     return true;
   }
 };
}
