// Short, wide layouts leave more space for the driveway and aim markers.
// CSS fills the viewport immediately. Ask for native landscape when possible
// and give portrait touch players a chance to rotate before play resumes.
export function createPuzzleFullscreen(stage,button,rotate,onRotationPause,{standalone=false}={}){
  let available=false,immersive=standalone;
  let entering=false,leaving=false,wasNative=false;
  let playing=false,portraitAllowed=false;
  let landscapeRequest;
  const ownsFullscreen=()=>document.fullscreenElement===stage;
  const portrait=window.matchMedia('(orientation: portrait)');
  const coarse=window.matchMedia('(pointer: coarse)');
  const touchDevice=()=>navigator.maxTouchPoints>0||coarse.matches;

  function offerRotation(){
    const waiting=available&&immersive&&playing&&touchDevice()&&portrait.matches&&!portraitAllowed;
    if(waiting===rotate.open)return;
    if(waiting)rotate.showModal();
    else rotate.close();
    onRotationPause(waiting);
  }

  function update(){
    stage.toggleAttribute('data-immersive',immersive);
    button.hidden=standalone||!available;
    button.textContent=immersive?'Exit full screen':'Full screen';
    offerRotation();
  }

  function unlockLandscape(){
    const request=landscapeRequest;
    landscapeRequest=null;
    try{request?.orientation.unlock?.();}catch{}
  }

  async function lockLandscape(){
    const orientation=window.screen?.orientation;
    if(!touchDevice()||portraitAllowed||typeof orientation?.lock!=='function'||landscapeRequest)return;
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
    if(standalone)return;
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
    if(!enabled){playing=false;portraitAllowed=false;}
    if(!enabled&&immersive&&!standalone)exit();
    else update();
  }

  function setPlaying(value){
    playing=value;
    offerRotation();
  }

  function continuePortrait(){
    portraitAllowed=true;
    unlockLandscape();
    offerRotation();
  }

  portrait.addEventListener('change',offerRotation);
  coarse.addEventListener('change',offerRotation);
  rotate.querySelector('button').addEventListener('click',continuePortrait);
  rotate.addEventListener('cancel',event=>{
    event.preventDefault();
    continuePortrait();
  });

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
  return {enter,exit,setAvailable,setPlaying};
}
