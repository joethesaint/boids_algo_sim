import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {heightAt} from './terrain.js';
import {createFlock} from './flock.js';
const $=id=>document.getElementById(id),mobile=matchMedia('(pointer:coarse)').matches,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});}catch(e){$('loading').textContent='This browser cannot start WebGL. Try Chrome or another device.';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;
const scene=new THREE.Scene();scene.background=new THREE.Color('#409cde');scene.fog=new THREE.FogExp2('#b9dcf0',.00105);
const camera=new THREE.PerspectiveCamera(52,1,.2,4000),controls=new OrbitControls(camera,$('world'));
controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=8;controls.maxDistance=620;controls.maxPolarAngle=Math.PI*.49;controls.enablePan=true;
scene.add(new THREE.HemisphereLight('#e6f5ff','#758998',1.4));const sun=new THREE.DirectionalLight('#fff6df',2.3);sun.position.set(-220,350,100);scene.add(sun);
const land=new THREE.PlaneGeometry(2600,2600,mobile?160:256,mobile?160:256);land.rotateX(-Math.PI/2);
const positions=land.getAttribute('position'),colors=[];
for(let i=0;i<positions.count;i++){const x=positions.getX(i),z=positions.getZ(i),h=heightAt(x,z);positions.setY(i,h);const color=new THREE.Color().setHSL(.285+Math.sin(x*.01+z*.005)*.012,.82,.19+.055*(h/90));colors.push(color.r,color.g,color.b);}
land.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));land.computeVertexNormals();
const grass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
// World-space blade-scale modulation adds texture without downloading photo assets.
grass.userData.time={value:0};
grass.onBeforeCompile=s=>{s.uniforms.uTime=grass.userData.time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 groundPos;').replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 groundPos;uniform float uTime;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<3;k++){v+=a*vn(p);p=p*2.03+17.;a*=.5;}return v;}`).replace('#include <color_fragment>',`#include <color_fragment>
vec2 g=groundPos.xz;
float meadow=fbm(g*.006);float tuft=fbm(g*.05);
diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.95,.78),diffuseColor.rgb*vec3(1.18,1.1,.72),smoothstep(.3,.75,meadow));diffuseColor.rgb*=.82+.3*fbm(g*.0025+3.1);
diffuseColor.rgb*=.88+.22*tuft;
float grain=h2(floor(g*3.));float blade=sin(g.x*1.7+sin(g.y*1.3)*2.)*sin(g.y*2.1+g.x*.4);
diffuseColor.rgb*=.93+.1*grain+.04*blade;
vec2 w=normalize(vec2(.8,.6));float gust=fbm(vec2(dot(g,w)*.012-uTime*.22,dot(g,vec2(-w.y,w.x))*.006));
diffuseColor.rgb*=.94+.16*smoothstep(.45,.8,gust);
diffuseColor.rgb+=vec3(.05,.05,.0)*smoothstep(.55,.85,gust);`);};
scene.add(new THREE.Mesh(land,grass));
const sky=new THREE.Mesh(new THREE.SphereGeometry(1800,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 direction;void main(){float t=max(normalize(direction).y,0.);vec3 color=mix(vec3(.16,.48,.82),vec3(.015,.12,.64),1.0-exp(-t*4.0));gl_FragColor=vec4(color,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));scene.add(sky);
// Actual 3D cumulus clusters, so orbiting produces parallax rather than a wallpaper layer.
const cloudMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{uTime:{value:0},uSun:{value:new THREE.Vector3(-220,350,100).normalize()}},
vertexShader:`varying vec2 vUv;varying vec3 vSeed;varying vec3 vSunView;uniform vec3 uSun;
void main(){vUv=uv;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
vSeed=instanceMatrix[3].xyz;vSunView=normalize((viewMatrix*vec4(uSun,0.)).xyz);
c.xy+=position.xy*vec2(max(sc.x,sc.z),sc.y*1.25)*2.9;gl_Position=projectionMatrix*c;}`,
fragmentShader:`varying vec2 vUv;varying vec3 vSeed;varying vec3 vSunView;uniform float uTime;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*vn(p);p=p*2.03+17.;a*=.5;}return v;}
void main(){vec2 q=vUv*2.-1.;float r=length(q);
vec2 np=q*1.7+vSeed.xz*.013+vec2(uTime*.012,0.);float n=fbm(np);float n2=fbm(np*2.3+5.);
float edge=r+(.5-n)*.75+(.5-n2)*.2;float a=1.-smoothstep(.3,.95,edge);
a*=smoothstep(-.8,-.25,q.y+(n-.5)*.35);if(a<.01)discard;
vec3 nrm=normalize(vec3(q*1.1,sqrt(max(.05,1.-r*r))));
float lit=dot(nrm,vSunView)*.5+.5;lit=mix(lit,1.,.25)*mix(.55,1.,smoothstep(-.7,.5,q.y));lit*=.8+.4*n2;
vec3 col=mix(vec3(.56,.63,.77),vec3(1.,.985,.95),smoothstep(.25,.9,lit));
gl_FragColor=vec4(col,a*.95);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),cloudGeom=new THREE.PlaneGeometry(1,1);
const cloudData=[],cloudDummy=new THREE.Object3D(),cloudGroup=new THREE.InstancedMesh(cloudGeom,cloudMat,22*6);
cloudGroup.instanceMatrix.setUsage(THREE.DynamicDrawUsage);cloudGroup.frustumCulled=false;scene.add(cloudGroup);
for(let i=0;i<22;i++)for(let j=0;j<6;j++)cloudData.push({x:-1100+(i*179)%2200+(j-2.5)*25,y:230+(i%4)*32+Math.sin(j*1.8+i)*9,z:-850+(i*347)%1800+(j%3-1)*17,s:[29+j%3*10,15+j%3*8,24+j%3*8]});
function updateClouds(time){cloudMat.uniforms.uTime.value=time;grass.userData.time.value=time;cloudData.forEach((p,i)=>{cloudDummy.position.set(((p.x+time*2+1300)%2600)-1300,p.y,p.z);cloudDummy.scale.set(...p.s);cloudDummy.updateMatrix();cloudGroup.setMatrixAt(i,cloudDummy.matrix);});cloudGroup.instanceMatrix.needsUpdate=true;}
updateClouds(0);

let flock,instance,simTime=0,paused=reduced,follow=false,scatterUntil=0,last=0,accumulator=0;
const birdLayers=[];
const MAX=mobile?60:120,dummy=new THREE.Object3D(),forward=new THREE.Vector3(0,0,1),heading=new THREE.Vector3(),orientation=new THREE.Quaternion(),movement=new THREE.Vector3(),predator=new THREE.Vector3(10000,10000,0);const levelMatrix=new THREE.Matrix4(),origin=new THREE.Vector3(),worldUp=new THREE.Vector3(0,1,0);
const keys=new Set();let held=0;const interactive=e=>e.target.closest('button,input,a,summary');
function home(){follow=false;$('follow').setAttribute('aria-pressed','false');controls.enabled=true;camera.position.set(95,85,115);controls.target.set(0,65,-100);controls.update();}
home();
const notify=text=>{$('message').textContent=text;setTimeout(()=>{if($('message').textContent===text)$('message').textContent='';},3500);};
function menu(open){$('settings').hidden=!open;$('menu').setAttribute('aria-expanded',String(open));if(open)$('close').focus();else $('menu').focus();}
$('menu').onclick=()=>menu($('settings').hidden);$('close').onclick=()=>menu(false);
$('home').onclick=home;
$('pause').setAttribute('aria-pressed',String(paused));$('pause').textContent=paused?'Resume':'Pause';
$('pause').onclick=()=>{paused=!paused;$('pause').setAttribute('aria-pressed',String(paused));$('pause').textContent=paused?'Resume':'Pause';};
$('follow').onclick=()=>{follow=!follow;controls.enabled=!follow;$('follow').setAttribute('aria-pressed',String(follow));};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('space').requestFullscreen)await $('space').requestFullscreen();else notify('Fullscreen is not available in this browser.');}catch{notify('Fullscreen was blocked by this browser.');}};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');resize();});
$('scatter').onclick=()=>{scatterUntil=simTime+4;notify('Flock scattered');};
const species=$('species');species.innerHTML='<option>Flamingos + Parrots</option>';species.disabled=true;
$('count').max=String(MAX);$('count').value=String(MAX);$('count-label').textContent=MAX+' flamingos · '+Math.round(MAX*.5)+' parrots';
$('count').oninput=()=>{const count=Number($('count').value),parrots=Math.max(12,Math.round(count*.5));birdLayers[0]?.setCount(count);birdLayers[1]?.setCount(parrots);flock=birdLayers[0]?.flock;instance=birdLayers[0]?.instance;$('count-label').textContent=count+' flamingos · '+parrots+' parrots';};
for(const [id,sign] of [['forward',1],['backward',-1]]){const el=$(id);el.addEventListener('pointerdown',e=>{held=sign;el.setPointerCapture(e.pointerId);});for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,()=>held=0);}
window.addEventListener('keydown',e=>{if(e.code==='Escape'){menu(false);return;}if(interactive(e))return;if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown'].includes(e.code)){e.preventDefault();keys.add(e.code);}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();held=0;});document.addEventListener('visibilitychange',()=>{last=0;accumulator=0;keys.clear();held=0;});
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();
function makeBirdLayer(gltf,max,scale,offset){let model;gltf.scene.traverse(o=>{if(o.isMesh)model=o;});const track=gltf.animations[0]?.tracks.find(t=>t.name.endsWith('morphTargetInfluences'));if(!model||!track)throw Error('Bird morph animation missing');model.geometry.computeBoundingBox();{const bb=model.geometry.boundingBox;scale=scale/Math.max(bb.max.x-bb.min.x,bb.max.y-bb.min.y,bb.max.z-bb.min.z);}const material=model.material.clone(),instance=new THREE.InstancedMesh(model.geometry,material,max);instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);instance.frustumCulled=false;scene.add(instance);const layer={instance,max,scale,offset,model,interpolant:track.createInterpolant(),duration:gltf.animations[0].duration,flock:null,count:0,setCount(count){layer.count=Math.max(1,Math.min(max,Math.floor(count)));layer.flock=createFlock(layer.count,heightAt);instance.count=layer.count;},update(){const current=layer.flock;for(let i=0;i<current.count;i++){const j=i*3;dummy.position.set(current.p[j],current.p[j+1],current.p[j+2]);heading.set(current.v[j],current.v[j+1],current.v[j+2]).normalize();levelMatrix.lookAt(heading,origin,worldUp);dummy.quaternion.setFromRotationMatrix(levelMatrix);dummy.scale.setScalar(scale*(1+(i%5)*.02));dummy.updateMatrix();instance.setMatrixAt(i,dummy.matrix);const weights=layer.interpolant.evaluate((simTime*(.82+(i%7)*.035)+i*offset)%layer.duration);for(let k=0;k<model.morphTargetInfluences.length;k++)model.morphTargetInfluences[k]=weights[k];instance.setMorphAt(i,model);}instance.instanceMatrix.needsUpdate=true;if(instance.morphTexture)instance.morphTexture.needsUpdate=true;}};layer.setCount(max);return layer;}
function updateBirds(){for(const layer of birdLayers)layer.update();}
function animate(now){requestAnimationFrame(animate);if(document.hidden){last=0;return;}const dt=last?Math.min((now-last)/1000,.1):0;last=now;
 if(!paused&&flock){accumulator+=dt;while(accumulator>=1/60){simTime+=1/60;for(const layer of birdLayers)layer.flock.step(1/60,simTime,simTime<scatterUntil?[35,75,15]:null);accumulator-=1/60;}updateBirds();updateClouds(simTime);}
 if(follow&&flock){const i=0,b=1-Math.exp(-dt*3);heading.set(flock.v[i],flock.v[i+1],flock.v[i+2]).normalize();movement.set(flock.p[i],flock.p[i+1],flock.p[i+2]);controls.target.lerp(movement,b);movement.addScaledVector(heading,-18);movement.y+=5;camera.position.lerp(movement,b);camera.lookAt(controls.target);}else{let travel=held+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),rise=(keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0);camera.getWorldDirection(heading);movement.copy(heading).multiplyScalar(travel*dt*45);movement.addScaledVector(new THREE.Vector3().crossVectors(heading,camera.up).normalize(),side*dt*45);movement.y+=rise*dt*35;camera.position.add(movement);controls.target.add(movement);camera.position.x=THREE.MathUtils.clamp(camera.position.x,-1000,1000);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-1000,1000);camera.position.y=Math.max(camera.position.y,heightAt(camera.position.x,camera.position.z)+3);controls.update();}
 camera.position.y=Math.max(camera.position.y,heightAt(camera.position.x,camera.position.z)+3);sky.position.copy(camera.position);renderer.render(scene,camera);$('readout').textContent=(flock?flock.count+' flamingos · '+(birdLayers[1]?.flock.count||0)+' parrots':'Loading birds')+' · '+(paused?'paused':follow?'following':'free view');
}
for(const el of [$('count'),$('follow'),$('scatter')])el.disabled=true;
async function init(){try{const flamingoUrl=window.__FLAMINGO_ASSET__||new URL('./assets/Flamingo.glb',import.meta.url).href;const parrotUrl=new URL('./assets/Parrot.glb',import.meta.url).href;const [flamingo,parrot]=await Promise.all([new GLTFLoader().loadAsync(flamingoUrl),new GLTFLoader().loadAsync(parrotUrl)]);const flamingoLayer=makeBirdLayer(flamingo,MAX,27,.173),parrotLayer=makeBirdLayer(parrot,Math.max(12,Math.round(MAX*.5)),24,.319);birdLayers.push(flamingoLayer,parrotLayer);flock=flamingoLayer.flock;instance=flamingoLayer.instance;updateBirds();for(const el of [$('count'),$('follow'),$('scatter')])el.disabled=false;$('loading').hidden=true;window.__bliss={flock:()=>flock,layers:()=>birdLayers,scene,instance,camera,renderer,heightAt,ready:true,gpu:false};}catch(e){$('loading').textContent='The bird models could not load. Reload to retry.';console.error(e);}}
init();
requestAnimationFrame(animate);
