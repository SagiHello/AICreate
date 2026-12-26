'use strict';
async function huashanMaterials(images){
 const T=THREE;
 const uniforms={sun:{value:new T.Vector3()},weights:{value:new T.Vector3()},mist:{value:1},detailCenter:{value:new T.Vector3(0,-100000,0)}};
 uniforms.middleCenter={value:new T.Vector3(0,-100000,0)};
 // Terrain uses its own baked irradiance, independent of the scene hemisphere.
 uniforms.trailFill={value:new T.Vector3()};
 const loader=new T.TextureLoader();
 await Promise.all(Object.entries(images).map(async ([id,data])=>{
  const tex=await loader.loadAsync(data);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  uniforms[id.replaceAll('-','_')]={value:tex};
 }));
 uniforms.canopyMap=uniforms.canopy;
 uniforms.lookouts={value:Array.from({length:14},()=>new T.Vector4())};
 if(!uniforms.contact){
  const blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  blank.needsUpdate=true;uniforms.contact={value:blank};
 }
 const pix=new Uint8Array(512*512*4);
 let state=42;
 for(let i=0;i<pix.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0;pix[i]=state>>>24;
 }
 const randomTex=new T.DataTexture(pix,512,512);
 randomTex.wrapS=randomTex.wrapT=T.RepeatWrapping;
 randomTex.magFilter=T.LinearFilter;randomTex.minFilter=T.LinearMipmapLinearFilter;randomTex.generateMipmaps=true;
 randomTex.needsUpdate=true;uniforms.grain={value:randomTex};
 const volume=new T.Data3DTexture(pix,64,64,64);
 volume.wrapR=volume.wrapT=volume.wrapS=T.RepeatWrapping;
 volume.magFilter=volume.minFilter=T.LinearFilter;
 volume.needsUpdate=true;uniforms.vol={value:volume};uniforms.inFlight={value:0};
 uniforms.cloudTime={value:0};
 const lib=`
 uniform sampler2D grain, sky, daylight;
 uniform highp sampler3D vol;
 uniform vec3 sun, weights;
 uniform float mist,inFlight,cloudTime;
 #define noon weights.y
 #define dusk weights.z
 #define dawn weights.x
 vec3 solar(){return vec3(1.018,.945,.823)*dawn+vec3(1.,.982,.953)*noon+vec3(1.034,.78,.503)*dusk;}
 vec3 fogCol(vec3 v){
   float s=pow(max(0.,dot(v,sun)),3.);
   return mix(vec3(.665,.768,.889)*dawn+vec3(.71,.814,.912)*noon+vec3(.738,.631,.703)*dusk,solar()*1.094,.72*s);
 }
 float value(vec2 p){return texture2D(grain,(p+.5)/512.).x;}
 float cloud(vec2 p){
   vec4 a=texture2D(grain,p/512.);
   vec4 b=texture2D(grain,p/203.);
   vec4 c=texture2D(grain,p/81.);
   return a.r*.51+b.g*.28+c.b*.14+value(p*13.)*.07;
 }
 // Integrate cloud density only along the portion of the sightline inside the
 // cloud bank. A fixed subpixel dither avoids visible slices at grazing angles.
 vec4 cloudBank(vec3 v,float d,vec3 fog){
   float vy=abs(v.y)<.00001?.00001:v.y;
   vec2 range=(vec2(990.,1590.)-cameraPosition.y)/vy;
   float first=max(0.,min(range.x,range.y)),last=min(d,max(range.x,range.y));
   if(first>=last||d<110.)return vec4(0.);
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float steps=inFlight>.5?4.:(inFlight<-.5?32.:16.);
   float ds=(last-first)/steps;
   vec3 tint=mix(fog,solar(),.275);
   float thick=0.,light=0.;
   for(int i=0;i<32;i++){
    if(float(i)>=steps)break;
    vec3 q=cameraPosition+v*(first+ds*(float(i)+.5+.38*(jitter-.5)));
    // Advect the entire density field in metres, never in screen space.
    // Wind increases over the inversion. Use the film clock for repeatability.
    vec2 wind=vec2(4.8,-1.7)*(.76+.44*smoothstep(1020.,1540.,q.y))*cloudTime;
    vec3 uvw=(q-vec3(wind.x,0.,wind.y))*vec3(.00178,.004,.00178)/64.;
    float n=texture(vol,uvw).r*.52+texture(vol,uvw*2.35).g*.28+
            texture(vol,uvw*6.81).b*.14+texture(vol,uvw*15.3).a*.06;
    float f=smoothstep(.474,.751,n-.416*pow(abs(q.y-1295.)/300.,2.));
    thick+=f;
    float openSky=smoothstep(1030.,1480.,q.y);
    if(f>.001&&inFlight<.5){
     vec3 g=uvw+sun*vec3(.00178,.004,.00178)*(117./64.);
     float shade=smoothstep(.48,.78,.63*texture(vol,g).r+.37*texture(vol,g*2.35).g);
     openSky=clamp(openSky*(1.-.28*shade)+.175*(1.-shade),.0,1.);
    }
    light+=f*openSky;
   }
   float brightness=light/(thick+.003);
   vec3 col=mix(tint,vec3(.995,.981,.957)*mix(vec3(1.),vec3(1.,.79,.67),dusk),brightness*.89);
   return vec4(col,(1.-exp(-thick*ds*.00322))*smoothstep(100.,940.,d));
 }
 vec3 atmosphere(vec3 c,vec3 p,float detail){
   vec3 delta=p-cameraPosition;
   float d=length(delta);
   vec3 v=delta/d;
   vec3 fog=fogCol(v);
   float valley=1.-smoothstep(965.,2090.,p.y);
   float vertical=smoothstep(.32,.91,-v.y);
   float optical=d*(1.-vertical*.65);
   float scale=(1.-.32*noon+.16*dusk)*max(.68,mist);
   float density=(.000111+.000128*valley)*scale;
   float depth=max(0.,optical-65.);
   float sunward=pow(max(0.,dot(v,sun)),4.);
   vec3 air=mix(vec3(.303,.446,.622),vec3(.334,.553,.796),noon);
   air=mix(air,vec3(.505,.424,.512),dusk);
   air=mix(air,fog,.29+.55*sunward);
   vec3 ray=(1.+.13*sunward)*mix(vec3(.82,1.,1.18),vec3(.98,1.,1.02),dusk);
   c=mix(air,c,exp(-density*depth*ray));
   if(mist>.1 && detail>.1&&optical<11200.){
    vec4 bank=cloudBank(v,d,fog);
    c=mix(c,bank.rgb,bank.a*(1.-vertical*.75));
   }
   float farBank=smoothstep(2350.,11340.,optical);
   c=mix(c,fog,farBank);
   return c;
 }
 `;
 const common=`attribute vec4 irradiance;
 centroid varying vec3 vPos,vN;
 centroid varying vec4 vI;
 centroid varying vec4 surfaceInfo;
 centroid varying vec2 landform;
 centroid varying vec2 groundCover;
 centroid varying float treesCover;`;
 const vertexShader=common+`
 #include <common>
 #include <shadowmap_pars_vertex>
 attribute float cover;
 attribute vec4 weather;
 attribute vec2 profile,rootPatch;
 void main(){
   vPos=position;vI=irradiance;vN=normal;treesCover=cover;surfaceInfo=weather;landform=profile;groundCover=rootPatch;
   vec4 worldPosition=vec4(position,1.);
   vec3 transformedNormal=mat3(viewMatrix)*normal;
   #include <shadowmap_vertex>
   gl_Position=projectionMatrix*viewMatrix*worldPosition;
 }`;
 const fragmentShader=lib+`
 #include <common>
 #include <packing>
 #include <shadowmap_pars_fragment>
 uniform bool receiveShadow;
 #include <shadowmask_pars_fragment>
 centroid varying vec3 vPos,vN;
 centroid varying vec4 vI;
 centroid varying vec4 surfaceInfo;
 centroid varying vec2 landform;
 centroid varying vec2 groundCover;
 centroid varying float treesCover;
 uniform sampler2D cliff_diff,cliff_nor_gl,stone,contact,rock_surface,rock_04,runoff,canopyMap;
 uniform vec4 lookouts[14];
 uniform vec3 trailFill;
 float structureShade(vec2 p){
   for(int i=0;i<14;i++){
     vec4 area=lookouts[i];
     vec2 q=p-area.xy;
     if(max(abs(q.x),abs(q.y))<16.){
       vec2 uv=(area.zw+q/40.+.501116)*vec2(.33333333,.2);
       return texture2D(contact,vec2(uv.x,1.-uv.y)).r;
     }
   }
   return 0.;
 }
 vec3 tri(sampler2D tex,vec3 p,vec3 w){
   return texture2D(tex,p.yz).rgb*w.x+texture2D(tex,p.xz).rgb*w.y+texture2D(tex,p.yx).rgb*w.z;
 }
 void main(){
   vec3 n=normalize(vN),p=vPos,eye=cameraPosition-p;
   vec3 w=n*n;w*=w;w/=dot(w,vec3(1.));
   float d=length(eye);
   // At the end of the aerial perspective interval the ridge and sky
   // coincide. Skip the subpixel normal maps entirely at that distance.
   vec3 farRay=-eye/max(.0001,d);
   float distAir=d*(1.-.65*smoothstep(.32,.91,-farRay.y));
   if(distAir>11340.){gl_FragColor=vec4(fogCol(farRay),1.);return;}
   vec3 distant=vec3(0.);
   if(distAir>4850.){
    float coverage=smoothstep(.18,.64,treesCover);
    vec3 albedo=mix(vec3(.603,.59,.553),vec3(.157,.216,.146),coverage);
    float shade=clamp(dot(vI.rgb,weights),0.,1.)*max(0.,dot(n,sun));
    vec3 fill=vec3(.326,.408,.524)*(.46+.54*vI.a);
    vec3 light=sqrt(fill*fill+solar()*solar()*shade);
    distant=atmosphere(albedo*light,vPos,1.);
    if(distAir>5960.){gl_FragColor=vec4(distant,1.);return;}
   }
   // Keep the long axis of the joint network aligned with gravity instead of
   // bending it around the local surface normal. Sample the relief gradient
   // from the same atlas and rotate it into each projection's tangent space.
   float cliff=1.-smoothstep(.45,.86,n.y);
   float longView=smoothstep(710.,4200.,d);
   vec4 strata=texture(vol,p/vec3(5952.,5808.,6100.));
   vec4 rocks=texture(vol,p/vec3(1160.,2180.,1280.));
   vec3 flakes=texture(vol,p/vec3(254.,397.,268.)+.006*rocks.yzw).rgb;
   vec3 warp=(strata.zyx-.5)*vec3(7.8,19.3,6.7)+(rocks.xyz-.5)*vec3(.86,3.78,.94);
   warp.xz+=(flakes.xy-.5)*.39;
   vec3 q=p+warp;
   float up=q.y-1950.;
   vec2 wallX=vec2((q.z+.041*up)/211.,(up-.16*q.x)/357.);
   vec2 wallZ=vec2((q.x-.031*up)/238.,(up+.125*q.z)/287.);
   vec2 bed=mat2(.91,.414,-.414,.91)*q.xz/69.;
   vec3 runX=texture2D(runoff,wallX+vec2(.563,.113)).rgb;
   vec3 runZ=texture2D(runoff,wallZ+vec2(.142,.437)).rgb;
   vec3 runY=texture2D(runoff,bed).rgb;
   float split=dot(w,vec3(runX.x,runY.x,runZ.x))-.658;
   vec3 wallGradient=w.x*vec3(0.,runX.b-.5,runX.g-.5)+
      w.y*vec3(runY.g-.5,0.,runY.b-.5)+w.z*vec3(runZ.g-.5,runZ.b-.5,0.);
   vec3 fineGradient=vec3(0.);
   float fineCut=0.;
   if(d<1930.){
     vec3 x=texture2D(runoff,wallX*vec2(3.81,4.99)+.1).rgb;
     vec3 z=texture2D(runoff,wallZ*vec2(-4.32,4.55)+.526).rgb;
     vec3 y=texture2D(runoff,bed*6.11).rgb;
     fineCut=(dot(w,vec3(x.x,y.x,z.x))-.658)*(1.-smoothstep(670.,1930.,d));
     fineGradient=w.x*vec3(0.,x.b-.5,x.g-.5)+
      w.y*vec3(y.g-.5,0.,y.b-.5)+w.z*vec3(.5-z.g,z.b-.5,0.);
   }
   // In reflected skylight the pale, intact granite sheets are cool grey.
   // Accumulated runoff darkens fissures near their catchments. Weathered
   // ledges carry a warmer feldspar tint and dark lichen at the tree line.
   float dryRim=max(0.,landform.y)*.62+max(0.,landform.x)*.38;
   float gully=max(0.,-landform.y)*.64+max(0.,-landform.x)*.36;
   float wetness=clamp(surfaceInfo.r+gully*.3,0.,1.);
   float roots=clamp(dot(weights,surfaceInfo.gba),0.,1.);
   float pocket=cloud((p.xz+vec2(.05,.23)*p.y)/13.4);
   float wash=smoothstep(.33,.91,strata.g*.43+rocks.r*.34+flakes.y*.23);
   float mineral=tri(cliff_diff,q/vec3(96.,173.,92.),w).g-.273;
   float grainy=tri(stone,p/20.3,w).g-.416;
   float chips=tri(cliff_diff,q/vec3(26.,54.,33.),w).g-.273;
   float sheet=cliff*smoothstep(.12,.85,strata.z);
   float upper=smoothstep(1330.,2090.,p.y);
   float valueShift=.068*(strata.g-.5)+.081*(rocks.b-.5)+.038*(flakes.z-.5);
   float brightness=.602+.039*upper+.039*sheet+.047*cliff+valueShift;
   brightness+=.93*mineral+.642*grainy+.683*chips;
   float exposure=smoothstep(.24,.71,.31*strata.r+.35*strata.b+.14*flakes.y+.2*rocks.g);
   float jointMask=(.23+.86*exposure)*(.81+.37*rocks.r);
   brightness+=jointMask*(split*(.287+.465*cliff)+fineCut*(.241+.128*flakes.b));
   float ledgeBand=dot(p,vec3(.244,1.,-.146))+.48*flakes.r+2.77*rocks.b;
   float band=texture2D(grain,vec2((p.z+.26*p.x)/43.,ledgeBand*.195)/512.).r;
   float exfoliation=smoothstep(.684,.956,band+.114*flakes.g)*smoothstep(.26,.83,rocks.b);
   float ferric=texture(vol,(p/vec3(25.7,59.,31.7)+rocks.rgb*.59)/64.).a;
   float oxide=smoothstep(.418,.738,.637*ferric+.212*flakes.r+.151*strata.g);
   brightness+=.063*dryRim-.149*gully-.043*exfoliation;
   brightness*=1.-cliff*(.146*oxide+.068*exposure+.084*exfoliation);
   brightness+=.05*(1.-exposure)*cliff;
   brightness*=1.-wetness*(.274+.26*wash)-.078*wash-.034*cliff*longView;
   // Granite sheets break along short, oblique ledges. Use a volume, so the
   // same seam turns a corner without a seam in the projection. The dark
   // undercut, oxide band and bevel are confined to that particular fracture.
   vec3 beds=texture(vol,(p+vec3(4.,1.57,4.)*flakes)/vec3(21.3,13.8,28.8)/64.).gba;
   float shelf=ledgeBand+8.95*strata.z+3.51*rocks.g+.774*flakes.b+.237*(chips+grainy);
   float trace=fract(shelf/17.69);
   float offset=sin(2.39*floor(shelf/17.69)+.46*(strata.b-.5));
   float scar=(trace-.38-.244*beds.b-.159*offset)*17.69;
   float footprint=clamp(fwidth(shelf),.023,.57);
   float flank=cliff*smoothstep(.486,.827,beds.g*.52+rocks.g*.21+strata.a*.27)
                  *(1.-smoothstep(730.,2600.,d))*(.296+.704*smoothstep(.255,.679,.61*beds.r+.39*flakes.g));
   float lip=(1.-smoothstep(.034,.204+footprint,abs(scar)))*flank;
   float recess=(1.-smoothstep(.032,.784+footprint,abs(scar+.363)))*flank;
   float rim=(1.-smoothstep(.02,.469+footprint,abs(scar-.365)))*flank;
   float iron=recess*smoothstep(.323,.826,oxide*.41+beds.r*.59);
   brightness+=rim*.081-cliff*lip*.249-recess*.101;
   vec3 rock=vec3(brightness)*vec3(1.023,1.,.976);
   rock+=iron*vec3(.091,-.049,-.139);
   rock+=vec3(.021,-.009,-.043)*(oxide-.36)*cliff;
   rock+=vec3(.027,.004,-.028)*((strata.a-.52)*1.66+(.54-wash)*.77);
   vec3 maskStone=tri(cliff_nor_gl,q/44.,w);
   vec3 normalMineral=vec3(maskStone.g-.5,maskStone.r-.5,.5-maskStone.g);
   vec3 under=texture(vol,(p/vec3(3.57,4.12,3.29)+rocks.rgb*.97)/64.).gba;
   float canopy=value((p.xz+p.y*.44)/2.61);
   float brush=dot(under-.5,vec3(.73,.48,.63))+.42*(canopy-.5);
   vec3 top=texture2D(canopyMap,(p.xz+warp.xz+vec2(.13,-.19)*p.y)/141.2).rgb;
   vec3 bushes=texture2D(canopyMap,(p.zx+warp.zx+vec2(.41,.34)*p.y)/76.8).rgb;
   float cluster=top.r*.75+bushes.r*.33-.56;
   float border=treesCover+(pocket-.5)*.71+grainy*.65+.19*brush+.73*chips+.91*cluster;
   float steep=smoothstep(.31,.73,n.y);
   float f=smoothstep(.218,.669,border-.36*(1.-steep))*smoothstep(.026,.261,treesCover);
   f*=.04+.96*steep;
   f=max(f,f*.92+smoothstep(.34,.69,border)*.078);
   // Bind plants to the same ledges that support their actual root points.
   // Fade out before the far mesh loses the resolution of an individual tree.
   float planted=smoothstep(6.,36.,d)*(1.-smoothstep(1940.,3370.,d));
   vec2 hold=groundCover*planted;
   float scurf=smoothstep(.267,.703,hold.y*.953+cluster*.818+brush*.396+chips*.88+
                          (pocket-.5)*.42+gully*.193+wetness*.11);
   scurf*=smoothstep(.05,.62,hold.y)*(.86+.14*steep);
   f=max(f,scurf*.873);
   float litter=hold.x*smoothstep(.126,.594,.471+.41*brush+.39*cluster+grainy);
   float stand=smoothstep(.07,.89,.52*strata.x+.48*rocks.a);
   float deciduous=.47*stand+.35*rocks.b+.18*under.x;
   vec3 foliage=mix(vec3(.076,.131,.12),vec3(.341,.384,.181),deciduous);
   foliage*=1.013+.26*brush+.31*(canopy-.5)+1.35*grainy+.16*(pocket-.5)+1.04*cluster;
   foliage=mix(foliage,foliage*vec3(.66,.77,.8),smoothstep(.22,.93,wetness));
   rock*=1.-.14*roots*(.67+.68*canopy)-.109*litter;
   foliage*=vec3(.94,.993,.943)*(1.-.082*litter);
   float occlusion=0.;
   if(d<785.){
     float fade=1.-smoothstep(164.,785.,d);
     vec3 wet=tri(rock_04,p/vec3(13.7,27.1,11.8),w);
     vec3 detail=tri(rock_surface,p/vec3(4.62,7.4,4.36),w);
     float lichen=detail.g-.378;
     float dust=wet.g-.468;
     rock+=vec3(.553,.53,.481)*(dust+1.09*lichen)*fade;
     rock*=1.-.19*cliff*smoothstep(.081,.26,-dust)*fade;
     foliage*=1.+fade*(.84*dust+.41*lichen);
     normalMineral+=(tri(cliff_nor_gl,p/5.37,w).yxy-vec3(.5,.5,.5))*vec3(.61,.61,-.61)*fade;
   }
   if(d<203.){
    float fade=1.-smoothstep(76.,203.,d);
    occlusion=structureShade(p.xz)*fade;
    vec3 localPos=p+vec3(.091,.054,-.066)*texture(vol,p/82.).b;
    float grit=tri(stone,localPos/1.68,w).g-.416;
    vec3 flake=texture(vol,localPos/42.).rgb;
    vec3 crystal=texture(vol,localPos/9.56).agb;
    float moss=smoothstep(.62,.871,.38*flake.g+.19*flake.b+.22*rocks.a+.21*crystal.b+2.2*grit+.26*occlusion);
    float exfoliate=tri(runoff,localPos/2.82,w).r-.658;
    // Exposed shoulders and trampled summit granite have weathered to an
    // ivory-grey. Give each slab a different mineral tint. Faint diagonal
    // breaks cross the drainage grain on horizontal rock.
    float slab=fade*smoothstep(.49,.946,n.y);
    vec2 bedding=mat2(.796,-.605,.605,.796)*(p.xz+vec2(.38,-.263)*p.y);
    vec2 grainFlow=bedding+(.063*flake.xy+.012*crystal.xz)+.16*flakes.yz;
    vec3 fractures=texture2D(runoff,grainFlow/vec2(12.95,17.33)).rgb;
    float fissure=clamp(.52-fractures.r,0.,.52)*smoothstep(.13,.659,flakes.r*.44+flake.b*.56);
    float pores=clamp(-grit*1.44+.461*(.46-crystal.y),0.,.66);
    rock+=slab*vec3(.062,.027,-.024)*(.54+.637*flakes.g+.33*flake.r);
    rock*=1.+fade*(.97*grit+.189*exfoliate-.208*occlusion+.147*(crystal.g-.5));
    rock*=1.-slab*(.748*fissure+.189*pores);
    normalMineral+=vec3(fractures.g-.5,0.,fractures.b-.5)*slab*.745;
    rock=mix(rock,rock*vec3(.611,.686,.419),moss*fade*.773);
    foliage*=1.+fade*(1.7*grit+.219*exfoliate);
   }
   vec3 base=mix(max(vec3(.037),rock),foliage,f);
   float shadow=d<1240.?getShadowMask():1.;
   float amb=clamp(vI.a,.028,1.);
   float shadeTree=smoothstep(.14,.93,roots+.41*brush+.66*cluster)*(.59-.34*f);
   float direct=clamp(dot(vI.rgb,weights),0.,1.)*shadow*(1.-shadeTree);
   direct*=1.-.303*litter*(1.-.37*f);
   vec3 gradient=(wallGradient*.99+fineGradient*.58+normalMineral*.81+vec3(0.,.37*rim-.43*recess,0.))*(1.-.892*f);
   vec3 bump=normalize(n+gradient-n*dot(gradient,n));
   vec3 crownN=normalize(vec3((top.g-.5)*1.54+(bushes.b-.5)*.53,.65,(top.b-.5)*1.54+(bushes.g-.5)*.53));
   float diffuse=max(0.,dot(bump,sun));
   diffuse=mix(diffuse,max(.03,dot(crownN,sun)),f*.7);
   vec3 skyLight=mix(vec3(.397,.466,.571),vec3(.531,.599,.682),noon)-vec3(.048,.057,.047)*dusk;
   skyLight+=trailFill*(1.-smoothstep(150.,950.,d));
   vec3 ambient=skyLight*(.42+.58*amb)*(.83+.17*n.y)*(.84+.16*shadow);
   ambient*=1.-.139*roots*(1.-.53*f)-.107*wetness-.117*litter;
   // Patchy cloud cover breaks the light into layers across the ridges.
   vec2 sunPoint=p.xz+sun.xz*((3270.-p.y)/max(.218,sun.y));
   float skyCover=smoothstep(.506,.773,cloud((sunPoint-vec2(6.7,-2.38)*cloudTime)/531.));
   float brightSun=(dawn*1.052+noon*.951+dusk*1.145)*(1.-.207*skyCover);
   ambient*=1.-.199*gully-.098*skyCover;
   float lambert=pow(diffuse,.874);
   vec3 beam=solar()*brightSun;
   vec3 color=base*sqrt(ambient*ambient+beam*beam*direct*lambert);
   color+=vec3(.012,.018,.023)*amb;
   // Water collecting along darker joints smooths the exposed mineral faces.
   // Keep the lobe broad on dry granite. The wet glint follows the sun and eye.
   float damp=cliff*smoothstep(.23,.77,wetness+.32*gully-.46*fineCut-.24*split);
   float halfAngle=max(0.,dot(bump,normalize(sun+normalize(eye))));
   float fresnel=pow(1.-max(0.,dot(bump,normalize(eye))),4.);
   color+=solar()*(.041*pow(halfAngle,14.)+damp*(.084+.155*fresnel)*pow(halfAngle,57.))
      *direct*(1.-f)*smoothstep(.0,.21,diffuse);
   color*=1.-occlusion*.554;
   color=atmosphere(color,vPos,1.);
   color=mix(color,distant,smoothstep(4850.,5960.,distAir));
   if(any(isnan(color))||any(isinf(color)))color=atmosphere(max(rock,.1)*skyLight,vPos,1.);
   gl_FragColor=vec4(color,1.);
 }`;
 const ground=new T.ShaderMaterial({uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...uniforms},lights:true,vertexShader,fragmentShader});
 const forest=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms,vertexShader:`
    attribute vec3 base;
    attribute vec4 crown, irradiance;
    uniform vec3 detailCenter,middleCenter;
    varying vec2 vUV;
    varying vec3 vPos;varying vec4 vI;
    varying float shade;
    varying vec2 canopyUV;
    uniform vec4 treeRange;
    void main(){
      vPos=base;canopyUV=uv;
      if(distance(detailCenter,base)<treeRange.x+treeRange.y*crown.w||distance(middleCenter,base)<treeRange.z+treeRange.w*crown.w){gl_Position=vec4(3.,3.,3.,1.);return;}
      vUV=vec2((uv.x+mod(crown.z,4.))*.25,(uv.y+1.-floor(crown.z*.25))*.5);shade=crown.w;vI=irradiance;
      vec4 mv=viewMatrix*vec4(base,1.);
      float tilt=clamp((cameraPosition.y-base.y)/length(mv.xyz),0.,1.);
      float side=(fract(crown.w*31.17)<.5?-1.:1.);
      mv.x+=side*position.x*crown.y;
      // Anchor the stem to world up. Gradually open the canopy for high
      // aerial views instead of collapsing it into a narrow line.
      vec3 lift=mix(viewMatrix[1].xyz*uv.y,vec3(0.,uv.y-.46*tilt*tilt,0.),smoothstep(.14,.83,tilt));
      mv.xyz+=lift*crown.x;
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader:lib+`
    varying vec2 vUV;
    varying vec3 vPos;varying vec4 vI;
    varying float shade;
    varying vec2 canopyUV;
    uniform sampler2D trees;
    void main(){
      vec2 p=canopyUV;
      float bend=(value(p*vec2(4.3,4.9)+shade*73.1)-.5);
      vec2 adjust=vec2(bend*.037,(value(p*vec2(5.5,4.1)+shade*321.2)-.5)*.051);
      vec2 inside=clamp(p+adjust*smoothstep(.07,.35,p.y),.002,.998);
      vec4 sampleTree=texture2D(trees,vUV+(inside-p)*vec2(.25,.5));
      if(sampleTree.a<.32)discard;
      float species=fract(shade*7.338);
      vec3 hue=mix(vec3(.102,.146,.112),vec3(.191,.234,.133),species*.85+.13);
      hue*=.836+.323*shade;
      float direct=dot(vI.rgb,weights)*.94;
      float glow=sampleTree.r*.998+.181;
      float leafMask=value(canopyUV*vec2(146.,127.)+shade*321.);
      float spray=value(canopyUV*vec2(27.,38.)+shade*93.);
      glow*=.715+.36*leafMask+.229*spray+.114*bend;
      vec2 crown=canopyUV-vec2(.5,.641);
      vec3 crownNormal=normalize(vec3(crown*2.6,sqrt(max(.001,1.-5.24*dot(crown,crown))))+vec3(0.,.57,0.));
      vec3 light=mat3(viewMatrix)*sun;
      float wrap=smoothstep(-.36,1.,dot(crownNormal,light));
      float rim=pow(max(0.,-light.z),2.)*smoothstep(.68,.99,canopyUV.y);
      float lightScatter=.571+.865*wrap+rim*.479;
      vec3 lighting=vec3(.471,.557,.762)*(.69+.31*vI.a)+solar()*direct*glow*lightScatter;
      vec3 color=hue*lighting*(glow*.811+.396);
      color*=.758+.236*smoothstep(.17,.842,canopyUV.y);
      color+=vec3(.01,.014,.019)*vI.a;
      color=atmosphere(color,vPos,1.);
      gl_FragColor=vec4(color,1.);
    }`
 });
 forest.shadowSide=T.DoubleSide;
 const sky=new T.ShaderMaterial({uniforms,depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 dir;
  void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:lib+`varying vec3 dir;
   void main(){
    vec3 n=normalize(dir);
    vec2 h=normalize(sun.xz);
    float phi=atan(n.z*h.x-n.x*h.y,dot(n.xz,h));
    vec2 uv=vec2(.638672+phi*.15915494,.527+asin(max(-.073,n.y))*.37);
    vec3 c=textureLod(sky,uv,0.).rgb;
    // Blue light from the zenith, with thin cirrus and a low aerosol veil.
    float altitude=smoothstep(-.042,.562,n.y);
    float aureole=max(0.,dot(n,sun));
    float silver=smoothstep(.09,.542,c.r-.45*c.b);
    vec3 cyan=mix(vec3(.54,.704,.87),vec3(.109,.315,.593),altitude);
    vec3 clear=cyan*(1.+.081*noon);
    vec3 cloudTint=vec3(1.,.955,.887)*dawn+vec3(.976,.993,1.)*noon+vec3(1.,.727,.529)*dusk;
    float cirrus=clamp((c.r*.671+c.g*.621-c.b*.42-.252)*1.87,.0,.91);
    c=mix(clear,cloudTint,clamp(.142*silver+cirrus*.843,0.,.95));
    c+=.72*(textureLod(sky,uv,0.).rgb-vec3(.533,.561,.627))*vec3(.31,.43,.48);
    c=mix(c,c*vec3(1.19,.814,.836)+vec3(.063,.043,.045),dusk);
    // Use a true equirectangular cloud layer. The three solar elevations
    // share an azimuth convention. Bend the latitude near the sun, preserving
    // the apparent scale of the low clouds and their horizon.
    float altitudeAngle=max(0.,asin(clamp(n.y,-1.,1.)));
    float sunAltitude=asin(sun.y);
    float rel=altitudeAngle/max(.19,sunAltitude);
    float elev=altitudeAngle*.31830989;
    float toSun=exp(-(phi*phi)*.76)*smoothstep(.0,.98,rel);
    elev+=toSun*(.26611328-sunAltitude*.31830989)*(1.-smoothstep(sunAltitude,1.56,altitudeAngle));
    vec2 sphereUV=vec2(.5949707+phi*.15915494,.502+elev);
    vec3 skyPhoto=textureLod(daylight,sphereUV,0.).rgb;
    float pearly=smoothstep(.377,.816,skyPhoto.r+.28*(skyPhoto.r-skyPhoto.b));
    vec3 baseCloud=skyPhoto*vec3(1.12,1.27,1.43)-vec3(.13,.096,.049);
    baseCloud=mix(baseCloud,skyPhoto*vec3(1.137,1.126,1.117),pearly);
    baseCloud*=mix(vec3(1.023,.99,.971),vec3(1.),noon);
    baseCloud=mix(baseCloud,baseCloud*vec3(1.448,.917,.737)+vec3(.094,.033,.031),dusk);
    float coverage=mix(.84,.684,dawn)*mix(1.,.61,dusk);
    c=mix(c,baseCloud,coverage*(.932+.068*pearly));
    c+=solar()*(pow(aureole,6.)*.085+pow(aureole,37.)*.091+pow(aureole,494.)*.259);
    c=mix(fogCol(n),c,smoothstep(-.038,.152,n.y));
    c=mix(c,vec3(1.,.982,.93),smoothstep(.99996,.999989,aureole));
    gl_FragColor=vec4(c,1.);
   }`});
 function setLight(index){
  uniforms.weights.value.set(+(index===0),+(index===1),+(index===2));
  uniforms.sun.value.set(...[[.86,.46,-.51],[.32,1.52,.947],[-.932,.34,.362]][index]).normalize();
 }
 setLight(0);
 return {ground,forest,sky,uniforms,setLight};
}
