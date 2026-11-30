// Short, wide layouts leave more space for the driveway and aim markers.
// CSS fills the viewport immediately. Native fullscreen and orientation
// locking are offered when the browser permits them on the same gesture.
export function createPuzzleFullscreen(stage,button){
  let available=false,immersive=false;
  let entering=false,leaving=false,wasNative=false;
  let landscapeRequest;
  const ownsFullscreen=()=>document.fullscreenElement===stage;

  function update(){
    stage.toggleAttribute('data-immersive',immersive);
    button.hidden=!available;
    button.textContent=immersive?'Exit full screen':'Full screen';
  }

  function unlockLandscape(){
    const request=landscapeRequest;
    landscapeRequest=null;
    try{request?.orientation.unlock?.();}catch{}
  }

  async function lockLandscape(){
    const touch=window.navigator.maxTouchPoints>0||window.matchMedia?.('(pointer: coarse)')?.matches;
    const orientation=window.screen?.orientation;
    if(!touch||typeof orientation?.lock!=='function'||landscapeRequest)return;
    const request={orientation};
    landscapeRequest=request;
    try{
      await orientation.lock('landscape');
    }catch{
      if(landscapeRequest===request)landscapeRequest=null;
    }
  }

  async function exitNative(){
    if(leaving||!ownsFullscreen()||typeof document.exitFullscreen!=='function')return;
    leaving=true;
    try{await document.exitFullscreen();}catch{}
    finally{leaving=false;}
  }

  function exit(){
    immersive=false;
    wasNative=false;
    unlockLandscape();
    update();
    return exitNative();
  }

  async function enter(){
    if(immersive)return;
    immersive=true;
    update();
    if(entering||document.fullscreenElement||typeof stage.requestFullscreen!=='function')return;
    entering=true;
    try{
      // Start the native request before yielding the Play button's gesture.
      await stage.requestFullscreen();
      if(!ownsFullscreen())return;
      if(!immersive){await exitNative();return;}
      wasNative=true;
      await lockLandscape();
    }catch{
      // The stage still fills the viewport when fullscreen is unavailable.
    }finally{
      entering=false;
    }
  }

  function setAvailable(enabled){
    available=enabled;
    if(!enabled&&immersive)exit();
    else update();
  }

  button.addEventListener('click',()=>{
    if(available)(immersive?exit:enter)();
  });
  document.addEventListener('fullscreenchange',()=>{
    if(ownsFullscreen()){
      if(immersive)wasNative=true;
      else exitNative();
    }else if(wasNative){
      exit();
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&immersive&&!stage.querySelector('dialog[open]'))exit();
  });
  update();
  return {enter,exit,setAvailable};
}
