import {copyFile, cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {parse, parseFragment, serialize} from 'parse5';

const mobile=fileURLToPath(new URL('.',import.meta.url));
const root=resolve(mobile,'..');
const output=resolve(mobile,'www');

function attribute(node,name){
  return node.attrs?.find(attr=>attr.name===name)?.value;
}
function setAttribute(node,name,value=''){
  const old=node.attrs.find(attr=>attr.name===name);
  if(old)old.value=value;
  else node.attrs.push({name,value});
}
function* nodes(node){
  yield node;
  for(const child of node.childNodes??[])yield* nodes(child);
}
function remove(node){
  const siblings=node.parentNode.childNodes;
  siblings.splice(siblings.indexOf(node),1);
}
function insert(parent,html){
  for(const node of parseFragment(html).childNodes){
    node.parentNode=parent;
    parent.childNodes.push(node);
  }
}

await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
const document=parse(await readFile(resolve(root,'index.html'),'utf8'));
const elements=[...nodes(document)].filter(node=>node.tagName);
const find=id=>elements.find(node=>attribute(node,'id')===id);
const head=elements.find(node=>node.tagName==='head');
const body=elements.find(node=>node.tagName==='body');
setAttribute(elements.find(node=>node.tagName==='html'),'data-native-game');
head.childNodes.find(node=>node.tagName==='title').childNodes[0].value='The Blind Zone';

for(const element of elements){
  if(element.tagName==='script'||element.tagName==='link'&&attribute(element,'rel')!=='stylesheet'||
    attribute(element,'class')==='mast'||attribute(element,'class')==='intro'){
    remove(element);
  }
  if(element.tagName==='a')element.attrs=element.attrs.filter(attr=>attr.name!=='href');
}
// The shared renderer updates these nodes. Keep them inert and leave only
// the campaign and app information reachable in the packaged interface.
for(const id of ['vehicleSetup','evidence','arHud','packingControls','roundReview','touchTools','placement']){
  setAttribute(find(id),'hidden');
  setAttribute(find(id),'inert');
}
for(const className of ['other-modes','readout']){
  const node=elements.find(element=>attribute(element,'class')===className);
  setAttribute(node,'hidden');
  setAttribute(node,'inert');
}
const intro=find('roundIntro').childNodes.find(node=>attribute(node,'class')==='round-card');
intro.childNodes.find(node=>node.tagName==='h3').childNodes[0].value='The Blind Zone';
const introButtons=intro.childNodes.find(node=>attribute(node,'class')==='row');
insert(introButtons,'<button id="appContinue" type="button" hidden>Continue campaign</button>');
insert(intro,'<button id="openAppInfo" type="button">Privacy &amp; credits</button>');
insert(find('screen'),'<p id="appLoading" class="round-card" role="status">Loading the driveway…</p>');
const policy=parse(await readFile(resolve(mobile,'privacy.html'),'utf8'));
const copy=serialize([...nodes(policy)].find(node=>attribute(node,'id')==='privacy-text'));
insert(find('play').childNodes.find(node=>node.tagName==='section'),`
  <dialog id="appInfo" aria-labelledby="appInfoTitle">
    <div class="round-card">
      <h3 id="appInfoTitle">Privacy &amp; credits</h3>
      ${copy}
      <p>The game uses Three.js and two open fonts, Barlow Condensed and Bricolage Grotesque.</p>
      <button id="closeAppInfo" type="button" class="primary">Done</button>
    </div>
  </dialog>
`);
insert(head,`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file: blindzone:; style-src 'self' 'unsafe-inline' file: blindzone:; img-src 'self' data: file: blindzone:; font-src 'self' file: blindzone:; base-uri 'none'; form-action 'none'">
<link rel="stylesheet" href="./standalone.css">`);
insert(body,'<script src="./game.js" defer></script>');
await Promise.all([
  writeFile(resolve(output,'index.html'),serialize(document)),
  copyFile(resolve(root,'street.css'),resolve(output,'street.css')),
  copyFile(resolve(mobile,'standalone.css'),resolve(output,'standalone.css')),
  copyFile(resolve(mobile,'node_modules/three/LICENSE'),resolve(output,'THREE-LICENSE.txt')),
  cp(resolve(root,'fonts'),resolve(output,'fonts'),{recursive:true}),
  cp(resolve(root,'cast'),resolve(output,'cast'),{recursive:true}),
]);
await build({
  absWorkingDir:mobile,
  entryPoints:[resolve(root,'ar.mjs')],
  outfile:resolve(output,'game.js'),
  bundle:true,
  format:'iife',
  minify:true,
  target:['safari17','chrome110'],
  nodePaths:[resolve(mobile,'node_modules')],
});
console.log('Bundled the offline campaign in mobile/www.');
