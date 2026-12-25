// Offline DEM refinement and sky visibility. Build with c++ -O3 -std=c++17
#include <vector>
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <thread>
#include <cstdint>
using namespace std;
constexpr int W=1537,H=1793,N=W*H;
int cols,rows;
float dx,dz,xo,zo;
vector<int16_t> dem,detailDem;
float detailX,detailZ;
int dw,dh;
float X[W],Z[H],Y[N],broad[N],tree[N],trailMask[N];
uint8_t sun[N*4];
struct Summit {float x,z,h,rx,rz,dh;};
vector<Summit> peaks;
struct Step {float x,y,z;};
vector<Step> path;
float sat(float t){return min(1.f,max(0.f,t));}
float smooth(float t){t=sat(t);return t*t*(3-2*t);}
float mixf(float a,float b,float t){return a+(b-a)*t;}
float noiseHash(int x,int y){
 uint32_t i=uint32_t(x)*1192747339u+uint32_t(y)*194321381u;
 i^=i>>16;i*=0x7feb352du;i^=i>>15;i*=0x846ca68bu;i^=i>>16;
 return (i>>8)*(2.f/16777216)-1;
}
float noise(float x,float z,float s){
 x/=s;z/=s;int i=floorf(x),j=floorf(z);
 float u=smooth(x-i),v=smooth(z-j);
 return mixf(mixf(noiseHash(i,j),noiseHash(i+1,j),u),mixf(noiseHash(i,j+1),noiseHash(i+1,j+1),u),v);
}
float cubic(float a,float b,float c,float d,float t){
 return b+.5f*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
float sampleGrid(float u,float v,int cols,int rows,vector<int16_t>& dem){
 // Extend ridges westward past the crop, in the far fog only.
 if(u<1)u=2-u;
 u=min(u,cols-2.001f);v=clamp(v,1.f,rows-2.001f);
 int i=int(u),j=int(v);u-=i;v-=j;float t[4];
 for(int k=0;k<4;k++){
  int16_t *d=&dem[(j+k-1)*cols+i];
  t[k]=cubic(d[-1],d[0],d[1],d[2],u);
 }
 return cubic(t[0],t[1],t[2],t[3],v);
}
float source(float x,float z){
 float a=(x-detailX)/dx,b=(z-detailZ)/dz;
 float w=smooth((min(min(a,b),min(dw-a,dh-b))-3)/23);
 if(w==1)return sampleGrid(a,b,dw,dh,detailDem);
 float coarse=sampleGrid((x-xo)/dx,(z-zo)/dz,cols,rows,dem);
 if(w==0)return coarse;
 return mixf(coarse,sampleGrid(a,b,dw,dh,detailDem),w);
}
float sq(float a){return a*a;}
float feather(float d,float radius,float falloff){return 1-smooth((d-radius)/falloff);}
// Photo-informed edits in local metres. Keep the existing mapped approach to
// the crest and use a soft skirt to meet the 30 m DEM outside each site.
float westAxis(float z){
 if(z<18)return -296.3f-.03f*(z+15);
 if(z<41)return mixf(-297,-289,(z-18)/23);
 if(z<71)return mixf(-289,-297,(z-41)/30);
 return -297-.125f*(z-71);
}
float westGrade(float z){
 return 2082.6f-.206f*max(z+4,0.f)-.258f*max(z-31,0.f)+.211f*max(z-75,0.f)
  -.084f*max(0.f,z-140)+.106f*max(0.f,z-194);
}
float chessAxis(float z){return 299.46f+.061f*(z-279)+1.85f*sinf((z-279)*.0865f);}
// Interpolate the mapped ridge line below the gate to the southern saddle.
float gateAxis(float z){
 if(z<282.92f)return 236.67f+.083f*(z-262.75f);
 if(z<302.55f)return 238.35f-.3765f*(z-282.92f);
 if(z<321.19f)return 230.96f-.317f*(z-302.55f);
 if(z<352.59f)return 225.05f-.50223f*(z-321.19f);
 return 209.28f-.938f*(z-352.59f);
}
float chessTop(float z){
 // This is an art-directed relative drop, not a surveyed elevation. The
 // pavilion and gate are both visible past the south flank in 05-07/15.
 return 2019.6f+max(0.f,299-z)*1.12f-max(0.f,min(12.f,z-299))*.98f
  +max(0.f,min(30.f,z-311))*.82f;
}
void refine(float x,float z,float &h,float &large){
 auto sculpt=[&](float v,float amount){
  h=mixf(h,v,amount);large=mixf(large,v,amount);
 };
 auto pad=[&](float cx,float cz,float w,float d,float level,float margin){
  float dist=hypotf(max(0.f,abs(x-cx)-w),max(0.f,abs(z-cz)-d));
  sculpt(level,feather(dist,0,margin));
 };
 // West, 02-05/07/08/24. A convex rock blade with a steep exposed west
 // face and a wooded, gentler east flank. The gallery sits back on the right.
 if(x>-490&&x<-175&&z>-212&&z<285){
  float u=x-westAxis(z),d=abs(u),t=feather(abs(z-88),115,62);
  float edge=9.6f+6*feather(abs(z),33,39)+2.3f*noise(x,z,38)+1.2f*noise(x,z,17);
  // Carry the ledge under the carved stone seen left of the gallery (02-11).
  // Place the foot of the steep scarp outside the stone's irregular footprint.
  float shoulder=feather(abs(z-22),9,19);
  float skirt=westAxis(z)+315.1f+.73f*noise(x,z,11)-.04f*sq(max(0.f,z-29));
  edge+=shoulder*max(0.f,skirt-edge);
  float p=max(-u-edge,0.f);
  float rim=max(0.f,d-2.7f);
  float drop=.103f*rim+.021f*sq(min(rim,16.f));
  if(u<0){
   drop-=shoulder*smooth((rim-5)/10)*3.05f;
   drop+=min(p,23.f)*(4.56f+.64f*noise(x,z,68))+min(max(p-23,0.f),83.f)*1.65f;
   drop+=min(1.f,p*.25f)*(noise(x,z,12)*4.2f+noise(x,z,5)*1.9f);
  }else drop+=.42f*max(0.f,u-16);
  float fluting=abs(noise(x*.65f,z,5.1f))*2+noise(x,z,18)*1.4f;
  float v=westGrade(z)-drop+smooth(rim/7)*(.52f*fluting-.56f);
  sculpt(v,t*feather(d,u<0?43:16,u<0?105:65));
  // The north tower stands on its own shoulder, not on the palace roof.
  float nk=clamp((-z-24)/73,0.f,1.f);
  float nu=x+296.3f-15.76f*nk;
  float top=2082.6f-42*nk-25*sq(sinf(nk*3.14159265f));
  top-=1.12f*max(0.f,-z-97);
  float cut=max(0.f,abs(nu)-5-3*noise(x,z,23));
  float wall=top-cut*(nu<0?2.45f:1.04f)+noise(x,z,7)*min(3.f,cut);
  sculpt(wall,smooth((-z-20)/12)*feather(-z,104,75)*feather(abs(nu),16,nu<0?70:39));
  pad(-299.6f,-14.85f,11.9f,9.2f,2082.6f,8.3f);
  pad(-285.5f,14.f,7.45f,10.15f,2075.9f,3.54f);
  pad(-284.f,5.67f,6.37f,3.42f,2075.9f,4.76f);
  pad(-280.54f,-93.35f,6.6f,7.3f,2041.5f,10);
 }
 // 01-09 and 02-16 show the *same* east side of West Peak. The raw DSM
 // exaggerates the nearer spur until it hides the entire south stair.
 if(x>-280&&x<-121&&z>-76&&z<142){
  float pocket=feather(hypotf((x+218)*1.12f,(z-25)*.844f),24,43);
  float shelf=2044.55f-.081f*(x+225)-.095f*(z-27)
   +3.57f*noise(x,z,27)+1.2f*noise(x,z,9)+.79f*noise(x,z,5.f);
  sculpt(min(h,shelf),pocket);
 }
 // East, 01-02/22. Flat part of Chaoyang Terrace ends in a vertical prow.
 if(x>127&&x<273&&z>-30&&z<142){
  float u=x-188.0925f,v=z-49.9008f;
  float d=hypotf(u,v);
  float q=max(0.f,u+v*.146f-6.1f+.032f*max(-v,0.f)*max(-v,0.f)+noise(x,z,16)*1.8f);
  float b=max(0.f,-v-8.5f+.09f*u);
  float w=max(0.f,v-7);
  float y=2096.2f-.37f*w-.34f*max(w-13,0.f)-.27f*max(-u-4,0.f);
  y-=hypotf(q*4.5f,b*3.06f)+noise(x,z,5)*min(3.f,(b+q)*.45f);
  sculpt(y,feather(d,18,40));
  pad(188.0925f,49.9008f,4.7f,6.6f,2096.2f,3.8f);
 }
 // The south shoulder of East Peak. Protect the narrow connecting spine
 // between the Chaoyang terrace and the building above Yaozi Fanshen.
 if(x>104&&x<304&&z>75&&z<297){
  float axis=z<143?180.21f+.306f*(z-70.5f):
   z<178?202.4f+.45f*(z-143):z<199?218.15f:z<214?218.15f-.919f*(z-199):
   z<237?204.35f:204.35f+.307f*(z-237);
  float level=2087.4f-.559f*min(68.f,z-75)+.439f*clamp(z-143,0.f,82.f)
            +2.11f*sinf((z-86)*.125f)-.184f*max(z-241,0.f);
  float a=x-axis,d=max(0.f,abs(a)-3.4f);
  float spine=level-d*(a>0?.326f:.178f)-max(0.f,d-15.f)*(a>0?1.49f:.65f)
     +smooth(d/7)*(noise(x,z,17)*3.081f+noise(x,z,4.3f)*.77f);
  float crest=feather(d,7,43)*smooth((z-75)/23)*smooth((289-z)/35);
  sculpt(max(h,spine),crest);
 }
 // 05-07/09/15. On the south side of the grey wall a flight of steps
 // rises from a long bare slab. Flatten the courtyard in the local frame.
 if(x>48&&x<264&&z>65&&z<355){
  // Rounded pine-covered shoulder under the viewing ledge. Rock ribs are
  // exposed on the outer face, curving south into a series of smaller slabs.
  float l=z-210, flank=152.f+.0029f*sq(l)+noise(x,z,38)*5.1f;
  float q=max(0.f,flank-x);
  float crease=abs(noise(z+q*.17f,x*.12f,4.7f));
  float face=2092.7f-.0026f*sq(x-197)-.0023f*sq(l-12.f)-.24f*max(z-244,0.f);
  face-=min(q,25.f)*1.63f+max(q-25,0.f)*.54f+smooth(q/5)*(5*crease+1.6f*noise(x,z,6));
  face+=noise(x,z,13)*2.f+noise(x,z,44)*5.7f+.64f*noise(x,z,5);
  float w=feather(abs(z-213),54,60)*feather(abs(x-161),44,39);
  w*=smooth((x-86)/40)*smooth((232-x)/24);
  sculpt(min(face,2094.2f+.73f*noise(x,z,9)),w*.91f);
 }
 if(x>119&&x<299&&z>218&&z<398){
  float dx=x-236.67f,dz=z-262.75f;
  float u=.995f*dx-.09983f*dz,v=.09983f*dx+.995f*dz;
  float side=x-gateAxis(z),d=max(0.f,abs(side)-2.34f);
  float drop=.419f*max(v-.77f,0.f)+.108f*max(v-29,0.f)-.22f*max(v-75,0.f);
  float slab=2074.8f-drop-smooth(d/6.f)*(.078f*d+.014f*sq(min(19.f,d))+.629f*noise(x,z,6.6f)+1.98f*noise(x,z,23));
  if(side>0)slab-=2.38f*max(0.f,d-9);
  float strength=feather(d,12,side>0?23:15)*smooth((z-243)/11)*smooth((389-z)/33);
  sculpt(slab,strength);
  float yard=hypotf(max(0.f,abs(u-1.6f)-16.9f),max(0.f,abs(v+5.88f)-9.41f));
  sculpt(2074.8f-.419f*max(v-.77f,0.f),feather(yard,0,10));
 }
 // Separate spur below the east peak, 01-01/10/11 and 06-16/17.
 if(x>211&&x<388&&z>175&&z<437){
  float u=x-chessAxis(z),v=z-351.61f;
  float d=hypotf(u,max(v,0.f));
  float wall=5.3f+6.6f*feather(abs(v),7,21)+noise(x,z,18)*1.84f;
  float shoulder=smooth((d-4.f)/7.f);
  wall+=shoulder*(noise(x,z,7)*2.12f+noise(x,z,3)*.827f);
  float fall=max(d-wall,0.f);
  float y=chessTop(z)-min(21.f,fall)*(u>0?5.73f:3.83f)-max(fall-21,0.f)*2.1f;
  // The head of the crag flares out on the viewer's right (01-01, 05-07).
  float apron=smooth((v+16.f)/28.f);
  y=mixf(y,2032.45f-1.42f*fall-.012f*sq(fall),apron);
  float joint=abs(noise(x+v*.18f,z*.32f,3.51f));
  y-=.083f*sq(min(12.f,d))+shoulder*(noise(x,z,9)*3.3f+noise(x,z,4)*2.6f+joint*4.3f);
  float taper=feather(d,18+5*apron,(u>0?46:32)+19*apron)*smooth((z-216)/61);
  // Keep the sill joining the neighbouring granite crown below the gate.
  if(u<0&&z<332){
   float bridge=feather(abs(z-282),19,30)*smooth((x-252)/17);
   float bench=2015.f-1.11f*(abs(z-279))+.115f*(284-x)
              +noise(x,z,13)*4.41f+noise(x,z,6)*1.87f;
   sculpt(max(h,bench),bridge);
   y=max(y,mixf(y,bench,bridge));
  }
  sculpt(y,taper);
  pad(303.89f,351.61f,4.87f,5.64f,2032.45f,4.92f);
 }
 // 03-14/15 and 05-14. Looking across the little saddle below South
 // Peak, the gate is between a bare granite boss and a wooded shoulder.
 // The mapped footpath junction at z=430 is shared with the upper trail.
 if(x>-103&&x<100&&z>342&&z<577){
  float u=x-12.17f,v=z-461.5f;
  float seam=x+3.4f*noise(x,z,11)+2.5f*noise(x,z,5);
  float joint=4.4f*abs(sinf(.358f*seam-.074f*z+noise(x,z,9)));
  float shoulder=feather(hypotf((x+44)*.81f,(z-427)*1.01f),25,41);
  float edge=x+37+.39f*abs(z-435)+.0065f*sq(z-435)+noise(x,z,14)*3.9f;
  float top=2127-abs(z-430)*.17f+noise(x,z,7)*1.11f+noise(x,z,22)*3.16f-
    max(0.f,edge+joint-.64f)*2.87f;
  sculpt(max(h,top),shoulder);
  // A low granite shelf carries the stone parapet. The far side falls
  // away towards the planked walk, whose route is deliberately not inferred.
  float boss=hypotf((x-36)*1.033f,(z-475)*.91f);
  float cap=2079.f-.014f*sq(boss)-.914f*max(0.f,boss-9)
     -sq(max(0.f,boss-16))*.062f+noise(x,z,11)*1.67f+noise(x,z,5)*1.325f;
  float wallY=2069.f+.51f*(z-446)-max(0.f,x-17)*1.57f+noise(x,z,7)*1.47f;
  float lip=feather(hypotf((x-38)*.927f,(z-452)*.855f),19,30);
  sculpt(min(h,max(cap,wallY)),lip*smooth((z-441)/18)*feather(x,41,12));
  sculpt(cap,feather(boss,10,12));
  // Sink the DEM shoulder into the meshed jointed cap. On the eastern
  // approach the granite should roll down behind, not through the vents.
  float face=feather(hypotf((x-40)*.833f,z-468.5f),9.2f,14.f);
  float slope=2071.39f+.251f*(z-469)-.034f*sq(max(x-39,0.f))
     +1.48f*noise(x,z,7)+.834f*noise(x,z,3.8f);
  sculpt(min(h,slope),face*smooth((z-445)/14));
  float fall=feather(abs(x+7),29,31)*smooth((v-20)/13)*feather(v,58,47);
  sculpt(min(h,2076.f-2.58f*max(v-20,0.f)+noise(x,z,6)*4),fall);
  // Carve the notch behind the masonry opening, so that the raised
  // gallery is silhouetted against the saddle and the eastern platform
  // remains visible along the trodden centre of the passage.
  float notch=feather(abs(x-10.864f),6.317f,20.781f)*smooth((v-2)/11)*feather(v,37,8);
  float bench=2076.63f-.672f*max(v-11.9f,0.f)-.043f*sq(max(v-19.f,0.f))+.178f*noise(x,z,3.664f);
  sculpt(min(h,bench),notch);
  pad(3.f,452.5f,4.68f,6.93f,2078.4f,7.636f);
  pad(21.f,470.96f,4.77f,4.71f,2077.45f,5.46f);
  pad(32.3f,464.5f,4.91f,5.57f,2067.6f,3.86f);
  float path=2076.5f+.538f*min(0.f,v+8.13f);
  float right=feather(abs(u),3.7f,u<0?4.7f:9.f);
  sculpt(path,right*smooth((v+43.5f)/12.f)*feather(v,5,7));
  pad(12.17f,461.5f,5.65f,9.54f,2076.5f,3.234f);
 }
 // Final turn from the footprint of the mapped Jinsuo-to-Yunu path
 // (45,122) to the level landing in 05-06. Avoid a 30 m DEM spike
 // at the hairpin by distributing the ascent over the last bend.
 if(x>23&&x<72&&z>84&&z<154){
  float dx=x-45.24f,dz=z-122.43f;
  float t=dx*.791f-dz*.6118f,u=dx*.6118f+dz*.791f;
  float sill=2042.5f-.634f*max(0.f,17.92f-t);
  float m=feather(abs(u),3.13f,9.17f)*smooth((t+12)/10)*feather(t,18,5.f);
  sculpt(sill,m);
 }
 // A keeper wall and a separate ribbed stone mesh flank the Yunu courtyard.
 if(x>37&&x<103&&z>69&&z<143){
  pad(68.6f,105.5f,8.4f,11.8f,2042.5f,10);
 }
 // South. Golden-roof compound below the summit, on a separate bench.
 if(z>284&&z<468&&x>-220&&x<-84){
  pad(-132.5f,323.15f,13.2f,11.3f,2122.9f,14);
  pad(-173.6f,411.45f,7.3f,6.8f,2154.9f,7.4f);
 }
 // A ledge flanking the open rock around the South Peak pine. A lower
 // pine stand rises on the far side. The local axis along the open turn
 // comes from the last leg of the route, which still uses its original bed.
 if(x>-254&&x<-144&&z>347&&z<445){
  float a=(x+173.60f)*.70526f-(z-411.45f)*.708947f;
  float b=-(x+173.60f)*.708947f-(z-411.45f)*.70526f;
  float reach=smooth((b-9.14f)/9.f)*smooth((51.f-b)/18.f);
  float lip=a+6.32f+.46f*noise(a,b,5.f)+.128f*max(b-18.f,0.f);
  float shelf=2154.9f-.183f*max(0.f,b-13.f)-.087f*max(0.f,a)
             +.71f*noise(a,b,5)+.67f*noise(a,b,16)-3.78f*max(0.f,-lip);
  int fx=lower_bound(X,X+W,x)-X,fz=lower_bound(Z,Z+H,z)-Z;
  sculpt(shelf,reach*feather(abs(a+2.5f),9.3f,10.3f)*(1-trailMask[fz*W+fx]));
 }
 // North. One descending ridge from the lookout to the stone arch. Do not
 // mistake the higher mountain seen in the background for this summit.
 if(x>51&&x<194&&z>-1367&&z<-1098){
  float u=x-121.8f-5.8f*sinf((z+1315)*.043f),d=abs(u);
  float v=max(0.f,z+1314);
  float top=1614.9f-.183f*v-.228f*max(0.f,v-56)+.37f*max(0.f,v-118);
  float cut=max(0.f,d-5-3*noise(x,z,21));
  float wall=top-cut*(u>0?1.54f:1.02f)+noise(x,z,8)*min(3.f,cut);
  sculpt(wall,feather(d,13,39)*smooth((z+1339)/16)*feather(z,-1164,45));
  pad(120.09f,-1323.6f,8.9f,8.9f,1614.9f,8);
  pad(121.f,-1265.f,7.4f,8.4f,1607.8f,10.8f);
  pad(116.4f,-1170.f,10.1f,8.9f,1578.3f,9.7f);
 }
}
float unsharp(float x,float z,float h){
 float blurred=(source(x+48,z)+source(x-48,z)+source(x,z+48)+source(x,z-48))*.25f;
 return clamp((h-blurred)*.31f,-17.f,17.f)*smooth((h-560)/600);
}
template <typename F> void parallel(F func){
 vector<thread> threads;
 for(int k=0;k<6;k++) threads.emplace_back([=]{
  for(int j=k;j<H;j+=6)for(int i=0;i<W;i++)func(i,j,j*W+i);
 });
 for(auto &t:threads)t.join();
}
void shape(int i,int j,int k){
 float x=X[i],z=Z[j],h=source(x,z),strength=smooth((h-450)/650);
 float slope=sqrtf(sq(source(x+14,z)-source(x-14,z))+sq(source(x,z+14)-source(x,z-14)))/28;
 float amp=.24f+.76f*smooth(slope*.86f);
 float a= x*.83f+z*.558f,b=z*.83f-x*.558f;
 float wx=7*noise(a,b,37)+2*noise(a,b,14)+.65f*noise(a,b,4);
 float wz=7*noise(122-a,b,49)+2*noise(a,771-b,12)+.7f*noise(a,b,4.7f);
 float n=source(x+wx*amp,z+wz*amp);
 float base=h+unsharp(x,z,h);
 // Sharpen the Canglong spine, which the DSM smooths into the adjacent gullies.
 float ridgeX=156+41*cosf((z+733)*.0063f)+noise(a,b,85)*9;
 float ridge=expf(-sq((x-ridgeX)/104))*smooth((z+1370)/520)*smooth((-z+5)/300);
 base+=ridge*(26+noise(a,b,130)*13);
 // Expose the west face and carve vertical fissures.
 float edge=noise(x,z,72)*18+noise(x,z,27)*6;
 base-=42*expf(-sq((x+465+edge)/113)-sq((z-42)/287));
 base-=27*expf(-sq((x-364+edge)/106)-sq((z-57)/188));
 float sharp=0,f=1;
 for(int t=0;t<5;t++){
  float r=abs(noise(a+wx,b+wz,36*f));
  sharp+=(.32f-r)*f*12;
  f*=.49f;float tmp=a;a=.8f*a-.6f*b;b=.6f*tmp+.8f*b;
 }
 float detail=(n-h)*.75f+amp*(sharp+noise(a,b,10)*1.5f+noise(a,b,4)*.85f);
 detail+=strength*(noise(a,b,77)*9+noise(x,z,31)*5+sharp*.53f);
 float flatten=0;
 float extra=0;
 for(auto &p:peaks){
  float u=x-p.x,v=z-p.z;
  float r=sq((u+wx+edge*.77f-.28f*v)/p.rx)+sq((v+wz+edge*.46f)/p.rz);
  if(r>10) continue;
  float d=sqrt(sq(u)+sq(v));
  float lift=p.dh*expf(-1.18f*r);
  if(p.z<-1000)lift*=1-.66f*smooth((v-12)/140);
  extra=max(extra,lift);
 }
 base+=extra;
 for(auto &p:peaks){
  float d=sqrt(sq(x-p.x)+sq(z-p.z));
  // Anchor the crest and make space for the actual summit marker.
  float top=p.h-max(0.f,d-8)*.36f;
  base=mixf(top,base,smooth((d-8)/33));flatten=max(flatten,1-smooth((d-7)/22));
 }
 broad[k]=base;
 h=base+detail*strength*(1-flatten);
 for(auto &p:peaks){
  float d=sqrt(sq(x-p.x)+sq(z-p.z));
  float radius=p.h<1700?143:(p.x>50&&p.z>90?85:177);
  float cap=p.h-max(d-9,0.f)*(.25f+.14f*noise(x,z,38)+.083f*noise(x,z,10)+.041f*noise(x,z,5));
  if(d<radius) h=mixf(min(h,cap),h,smooth((d-radius*.64f)/(radius*.36f)));
 }
 refine(x,z,h,broad[k]);
 // At Jinsuo the raw samples and the sharpened ridge were separated by a
 // rock lip. Make a continuous saddle, with a stair bed on the north side.
 float gateX=x-118.61f,gateZ=z+163.99f;
 float gateDist=hypotf(gateX,gateZ);
 if(gateDist<50){
  float side=-.99f*gateX-.14112f*gateZ;
  float along=.14112f*gateX-.99f*gateZ;
  float approach=max(0.f,along-1.6f),exit=max(0.f,-along-3.1f);
  float grade=.215f*approach+.302f*min(4.3f,approach);
  float bed=source(118.61f,-163.99f)+8.4f-grade+.53f*max(0.f,exit-9.5f);
  float cut=1-smooth((abs(side)-7.4f)/15);
  cut*=1-smooth((abs(along)-17)/21);
  float rock=smooth((abs(side)-3.f)/7.f)*(1.6f+noise(x,z,3)*.84f);
  bed+=rock*smooth((abs(side)-3)/5)+smooth((abs(along)-13)/14)*noise(x,z,6)*.51f;
  h=mixf(h,bed,cut);broad[k]=mixf(broad[k],bed,cut);
 }
 // The 30 m raster cannot represent a knife-edge crest. Reconstruct the
 // narrow saddle under the authored Canglong stair flight, then feather
 // the surrounding rock into the original mountainside on both flanks.
 if(x>150 && x<320 && z>path.front().z-21 && z<path.back().z+21){
  auto upper=lower_bound(path.begin(),path.end(),z,[](const Step &s,float z){return s.z<z;});
  int end=clamp(int(upper-path.begin()),1,int(path.size())-1);
  const Step &p=path[end-1],&q=path[end];
  float dx=q.x-p.x,dz=q.z-p.z,dy=q.y-p.y;
  float d2=dx*dx+dz*dz;
  float along=((x-p.x)*dx+(z-p.z)*dz)/d2;
  float side=((x-p.x)*dz-(z-p.z)*dx)/sqrtf(d2);
  float d=abs(side);
  float taper=smooth((z-path.front().z+19)/14)*smooth((path.back().z+19-z)/14);
  float mask=(1-smooth((d-12)/42))*taper;
  float shoulder=2.3f+.63f*noise(x,z,9)+.32f*noise(x,z,4);
  float fall=max(d-shoulder,0.f)*(1.72f+.47f*noise(x,z,15));
  float cracks=(noise(x,z,8)*2.4f+noise(x,z,3)*.95f)*smooth((d-2)/6);
  float bed=p.y+dy*along-.49f-.06f*min(3.f,d)-fall+cracks;
  h=mixf(h,bed,mask);broad[k]=mixf(broad[k],bed,mask);
  // A short overlook at the end of the demonstration flight.
  const Step &last=path.back();
  float u=x-last.x,v=z-last.z;
  float terrace=(1-smooth((abs(u)-3.4f)/6))*smooth((v+5)/3)*(1-smooth((v-4.1f)/9));
  float platform=last.y-.72f+min(0.f,v+.066f*u)*.9f;
  h=mixf(h,platform,terrace);broad[k]=mixf(broad[k],platform,terrace);
 }
 Y[k]=roundf(h*10)*.1f;
}
float lookup(float x,float z,int &a,int &b){
 while(a>0&&X[a]>x)--a;
 while(b>0&&Z[b]>z)--b;
 while(a<W-2&&X[a+1]<x)++a;
 while(b<H-2&&Z[b+1]<z)++b;
 float u=(x-X[a])/(X[a+1]-X[a]),v=(z-Z[b])/(Z[b+1]-Z[b]);
 int k=b*W+a;
 return mixf(mixf(Y[k],Y[k+1],u),mixf(Y[k+W],Y[k+W+1],u),v);
}
float horizon(int i,int j,float x,float z,float len){
 float h=Y[j*W+i];int a=i,b=j;
 float maxGrad=-1;
 for(float d=3;d<len;d=d*1.155f+1.5f){
  float u=X[i]+x*d,v=Z[j]+z*d;
  if(u<X[0]||u>X[W-1]||v<Z[0]||v>Z[H-1])break;
  maxGrad=max(maxGrad,(lookup(u,v,a,b)-h-.8f)/d);
 }
 return maxGrad;
}
// Joint planes run through the solid in world space. Their intersections with
// the skin of a steep face form buttresses, with a narrow slot and a broader
// weathered shoulder to either side. Work on a second buffer so row order has
// no influence on the results. The mapped trail and authored platforms stay put.
float preserved[N],oldY[N],storage[N];
uint8_t weather[4*N];
void protect(float x,float z,float radius,float featherWidth){
 float reach=radius+featherWidth;
 int a=lower_bound(X,X+W,x-reach)-X;
 int b=lower_bound(Z,Z+H,z-reach)-Z;
 for(int j=b;j<H&&Z[j]<z+reach;j++)for(int i=a;i<W&&X[i]<x+reach;i++){
   float v=feather(hypotf(X[i]-x,Z[j]-z),radius,featherWidth);
   preserved[j*W+i]=max(preserved[j*W+i],v);
 }
}
void relief(int i,int j,int k){
 if(i<10||j<10||i>=W-10||j>=H-10||preserved[k]>=1)return;
 float h=oldY[k],x=X[i],z=Z[j];
 float reach=.25f*(X[i+1]-X[i-1]+Z[j+1]-Z[j-1]);
 float mask=smooth((h-710.f)/635.f)*smooth((17.f-reach)/14.f)*(1-preserved[k]);
 if(mask<.002f)return;
 float gx=(oldY[k+3]-oldY[k-3])/(X[i+3]-X[i-3]);
 float gz=(oldY[k+3*W]-oldY[k-3*W])/(Z[j+3]-Z[j-3]);
 float s=hypotf(gx,gz),inv=1.f/max(.012f,s);
 float cliff=smooth((s-.53f)/1.41f);
 if(cliff<.001f)return;
 float tx=-gz*inv,tz=gx*inv;
 // Fill the fine-scale ripples of the interpolated DSM within individual
 // sheets. Retain the larger convexity at the prow of each sheet.
 auto avg=[k](int n){
  float card=oldY[k-n]+oldY[k+n]+oldY[k-n*W]+oldY[k+n*W];
  float diag=oldY[k-n-n*W]+oldY[k+n+n*W]+oldY[k+n-n*W]+oldY[k-n+n*W];
  return card*.17f+diag*.08f;
 };
 float smoothness=clamp((avg(1)-h)*.87f+(avg(2)-h)*.33f,-3.f,3.f);
 float shoulder=clamp((h-avg(8))*.255f,-6.2f,4.91f);
 float crumple=.84f*noise(x,z,29.f)+.42f*noise(x,z,9.f)+.22f*noise(x,z,4.7f);
 auto joint=[&](float u,float v,float pitch,float interval,float group){
  float q=(x*u+z*v+pitch*(h-1900)+crumple+group*143.71f)/interval;
  int segment=int(floorf(q+.5f));
  float shift=noiseHash(segment,int(group)+8);
  float trace=abs(q-segment+.29f*shift)*interval;
  float incidence=abs(u*tx+v*tz);
  float length=.62f+.51f*noise(x+group*31.f,z,63.f)+.32f*shift;
  float width=2.37f+1.69f*shift+.75f*crumple;
  float split=expf(-trace/(max(width,1.03f)))*.78f+
              .22f*expf(-trace/(interval*.195f));
  float block=.27f*smooth(trace/11.12f);
  return smooth((incidence-.2f)/.58f)*sat(length)*(block-split);
 };
 float rock=joint(.947f,.321f,.043f,47.9f,3.f)*1.22f
           +joint(-.252f,.968f,-.054f,35.7f,6.f)
           +joint(.49f,.872f,.017f,19.61f,15.f)*.45f;
 float dz=cliff*(smoothness+shoulder+rock*min(17.f,5.2f+3.45f*s));
 // A summit cannot be overtopped by a procedural accent.
 float cap=smooth((2154.7f-h)/23.f);
 Y[k]=roundf((h+mask*min(dz,dz*cap))*10.f)*.1f;
}
// Route the runoff over the final triangulated relief. Distribute downhill
// flux between lower neighbours rather than producing single-pixel rivers.
// A saturated catchment below a ledge stains the stone and supports shrubs.
void catchments(){
 vector<int> order;
 for(int j=2;j<H-2;j++)for(int i=2;i<W-2;i++){
  int k=j*W+i;
  if(Y[k]<501.f||X[i+1]-X[i]>28.f||Z[j+1]-Z[j]>28.f)continue;
  order.push_back(k);
  storage[k]=.64f+.28f*noise(X[i],Z[j],53.f);
 }
 sort(order.begin(),order.end(),[](int a,int b){return Y[a]>Y[b]||(Y[a]==Y[b]&&a<b);});
 int around[]={-W-1,-W,-W+1,-1,1,W-1,W,W+1};
 for(int k:order){
  float sum=0.f,rate[8];
  for(int i=0;i<8;i++){
   float rise=max(0.f,Y[k]-Y[k+around[i]]);
   float steep=rise*((i==0||i==2||i==5||i==7)?.7071f:1.f);
   rate[i]=steep*steep*steep;sum+=rate[i];
  }
  if(sum<.001f)continue;
  float volume=min(storage[k],119.f)*.964f/sum;
  for(int i=0;i<8;i++)storage[k+around[i]]+=volume*rate[i];
 }
 for(int k:order){
  float concavity=.25f*(Y[k-W]+Y[k+W]+Y[k-1]+Y[k+1])-Y[k];
  float wet=smooth((logf(storage[k]+.52f)-1.55f)/2.56f)*(.64f+.36f*smooth((concavity+.7f)/3.f));
  weather[4*k]=roundf(255.f*sat(wet+.32f*smooth((concavity-.61f)/3.47f)));
 }
}
constexpr float lights[3][3]={{.86f,-.51f,.46f},{.32f,.947f,1.52f},{-.932f,.362f,.34f}};
// Shadows of neighbouring crown masses. This is applied only to the ground,
// separately from the terrain horizon seen by the trees themselves.
void canopyShade(int i,int j,int k){
 if(i<11||j<11||i>=W-11||j>=H-11||Y[k]<640.f)return;
 float dx=X[i+1]-X[i],dz=Z[j+1]-Z[j];
 if(dx>15.f||dz>15.f)return;
 for(int m=0;m<3;m++){
  auto &v=lights[m];
  if(sun[4*k+m]<2)continue;
  float occl=0;
  for(float d=1.73f;d<29.f;d+=2.37f){
   float q=i+d*v[0]/dx,r=j+d*v[1]/dz;
   int a=int(q),b=int(r),ix=a+b*W;
   if(a<0||a>=W-1||b<0||b>=H-1)break;
   auto read=[&](float *p){return mixf(mixf(p[ix],p[ix+1],q-a),mixf(p[ix+W],p[ix+W+1],q-a),r-b);};
   float g=read(tree);
   if(g<.11f)continue;
   float base=read(Y)-Y[k]-d*v[2];
   float top=base+1.3f+g*7.44f;
   float occlusion=g*smooth((top+1.4f)/3.88f)*smooth((4.3f-base)/4.15f);
   occl=max(occl,occlusion);
  }
  weather[4*k+1+m]=roundf(255*sat(occl));
 }
}

void bake(int i,int j,int k){
 int l=max(i-1,0),r=min(i+1,W-1),t=max(j-1,0),b=min(j+1,H-1);
 auto slope=[=](const float *y){return sqrtf(sq((y[j*W+r]-y[j*W+l])/(X[r]-X[l]))+sq((y[b*W+i]-y[t*W+i])/(Z[b]-Z[t])));};
 float x=X[i],z=Z[j],h=Y[k];
 float s=slope(broad)*.67f+slope(Y)*.33f;
 float wet=weather[k*4]/255.f;
 float threshold=1.52f+noise(x,z,105)*.23f+noise(x,z,32)*.25f+noise(x,z,12)*.18f+noise(x,z,5)*.15f;
 threshold-=.31f*smooth((h-1680)/450);
 float bench=smooth((2.11f-slope(Y))*.95f);
 threshold+=wet*.62f+.31f*(bench-.5f);
 tree[k]=smooth(.48f+(threshold-s)*2.09f);
 // Dark small pines root along fissures, leaving the steep bare plates clear.
 float seam=wet*wet*smooth((3.85f-slope(Y))*.67f)*smooth((noise(x,z,14)+.37f)*1.68f);
 tree[k]=max(tree[k],seam*.78f);
 for(auto &p:peaks)tree[k]*=smooth((sqrtf(sq(x-p.x)+sq(z-p.z))-10)*.085f);
 tree[k]*=smooth((hypotf(x-118.61f,z+163.99f)-8)/7);
 auto clear=[&](float cx,float cz,float rx,float rz){
  tree[k]*=smooth((hypotf((x-cx)/rx,(z-cz)/rz)-1)*2.5f);
 };
 if(x<0){
  if(z<-25)clear(-280.54f,-93.35f,11,14);
  clear(-285.5f,14,12,16);
  clear(-278,7,9,15);
  clear(-281.6f,51.25f,11.43f,10.3f);
  clear(-286.1f,-18.95f,8.4f,11.1f);
  if(x>-270&&x<-122&&z>-68&&z<134){
   float pocket=feather(hypotf((x+207)*1.2f,(z-27)*.943f),27,43);
   tree[k]=max(tree[k],pocket*clamp(.839f+.256f*noise(x,z,36)+.18f*noise(x,z,11),.28f,1.f));
  }
  if(z>-28&&z<260){
   float u=x-westAxis(z);
   tree[k]*=1-feather(abs(z-99),104,21)*feather(abs(u+9.5f),15,4);
  }
  clear(-132.5f,323.15f,20,16);
  if(z>344&&z<441&&x>-264&&x<-119){
   float a=(x+173.60f)*.70526f-(z-411.45f)*.708947f;
   float b=-(x+173.60f)*.708947f-(z-411.45f)*.70526f;
   float shelf=feather(abs(a+2.74f),8.4f,8.f)*feather(abs(b-13.5f),8.8f,5.f);
   tree[k]*=1-shelf;
  }
 }else{
  // The summit itself is open, but the faces around the Yunu courtyard
  // carry islands of pine forest on the less steep granite shelves (05-01).
  if(x>4&&x<153&&z>32&&z<195){
   float pocket=feather(hypotf((x-70)*.97f,(z-112)*.84f),39,24);
   float ledge=smooth((2.72f-s)*.82f);
   float shade=.697f+.491f*noise(x,z,17)+.282f*noise(x,z,6);
   float patch=clamp(shade,.13f,.982f)*(.34f+.66f*ledge);
   tree[k]=max(tree[k],patch*pocket);
  }
  if(x>62&&x<172&&z>-1321&&z<-1190){
   float bank=feather(hypotf(x-119,(z+1251)*.52f),21,13);
   float flank=smooth((abs(x-119)-5.9f)/4.3f);
   tree[k]=max(tree[k],clamp(.65f+.41f*noise(x,z,21)+.2f*noise(x,z,6),.07f,.93f)*bank*flank);
  }
  // Stand of mature evergreens visible above the steep grey slabs in 05-07/15.
  if(x>60&&x<268&&z>63&&z<374){
   float r=hypotf((x-177)*1.50f,(z-219)*.843f);
   float green=feather(r,73,36)*smooth((x-111)/29)*smooth((251-x)/28);
   float soil=smooth((2.3f-s)*1.05f);
   float patches=.937f+.185f*noise(x,z,27)+.217f*noise(x,z,8);
   float exposed=feather(hypotf(x-201,(z-242)*.817f),12,11);
   tree[k]=max(tree[k],green*(1-exposed)*clamp(patches,.42f,1.f)*(.47f+.53f*soil));
   // The forest breaks at the high lip. Keep the broader granite faces
   // underneath exposed, with an irregular border of smaller outcrops.
   float lip=145+.0031f*sq(z-208)+6.8f*noise(x,z,24)+3.4f*noise(x,z,9);
   float wall=feather(abs(z-225),36,46)*smooth((x-86)/38)*smooth((lip-x+4)/11);
   tree[k]*=1-.976f*wall;
   float gap=feather(hypotf(x-219,(z-264)*1.12f),25.f,11.f);
   tree[k]*=1-gap;
  }
  clear(184,62,11,28);
  clear(238,257,25,19);
  if(z>251&&z<388)tree[k]*=1-smooth((z-251)/12)*smooth((388-z)/19)*feather(abs(x-gateAxis(z)-1),9,7);
  clear(71,108,14,17);
  clear(91,100,10,8);
  clear(116,-1170,17,18);clear(121,-1265,12,16);
  if(z>268&&z<370)tree[k]*=smooth((abs(x-chessAxis(z))-8)/5);
  clear(303.89f,351.61f,13,13);
 }
 if(z>362&&z<526&&x>-104&&x<99){
  clear(13,461,18,19);clear(34,476,21.4f,24.78f);clear(12.3f,443,5.723f,13.65f);
  clear(31.3f,464.5f,7.34f,10.27f);
  // Preserve the rock and the perforated wall in the eastern sight line.
  clear(46.7f,452.f,13.f,12.f);
  clear(10.98f,474.6f,12.7f,10.54f);
 }
 if(x>27&&x<81&&z>86&&z<152){
  float t=(x-45.24f)*.791f-(z-122.43f)*.6118f,u=(x-45.24f)*.6118f+(z-122.43f)*.791f;
  float beside=feather(abs(u),3.12f,4.83f)*feather(abs(t-9.647f),11.416f,4.27f);
  tree[k]*=1-.86f*beside;
 }
 if(x>192&&x<273&&z>path.front().z-6&&z<path.back().z+14){
  auto upper=lower_bound(path.begin(),path.end(),z,[](const Step &s,float z){return s.z<z;});
  const Step& closest=upper==path.end()?path.back():*upper;
  tree[k]*=smooth((hypotf(x-closest.x,z-closest.z)-5.8f)/6.7f);
  tree[k]*=smooth((hypotf(x-path.back().x,z-path.back().z-2.f)-8.f)/5.f);
 }

 for(int m=0;m<3;m++){
  const auto &v=lights[m];
  float e=horizon(i,j,v[0],v[1],4500);
  sun[k*4+m]=roundf(255*smooth(.52f+(v[2]-e)*(m==1?4:10)));
 }
 float occ=0;
 for(int m=0;m<8;m++){
  float a=m*.785398f;
  float e=horizon(i,j,cos(a),sin(a),320);
  occ+=e/sqrt(1+e*e);
 }
 sun[4*k+3]=255*sat(1-occ*.128f);
}
int main(){
 if(scanf("%d%d%f%f%f%f",&cols,&rows,&xo,&zo,&dx,&dz)!=6)return 1;
 dem.resize(cols*rows);auto file=fopen("data/dem.bin","rb");
 if(!file||fread(dem.data(),2,cols*rows,file)!=cols*rows*1u)return 2;
 fclose(file);
 if(scanf("%d%d%f%f",&dw,&dh,&detailX,&detailZ)!=4)return 3;
 detailDem.resize(dw*dh);file=fopen("data/detail.bin","rb");
 if(!file||fread(detailDem.data(),2,dw*dh,file)!=dw*dh*1u)return 4;
 fclose(file);
 int n;
 if(scanf("%d",&n)!=1||n<2)return 5;
 path.resize(n);
 for(auto &s:path)if(scanf("%f%f%f",&s.x,&s.y,&s.z)!=3)return 6;
 if(scanf("%d",&n)!=1||n<1)return 7;
 vector<pair<float,float>> reserved(n);
 for(auto &s:reserved)if(scanf("%f%f",&s.first,&s.second)!=2)return 8;
 Summit p;
 while(scanf("%f%f%f%f%f",&p.x,&p.z,&p.h,&p.rx,&p.rz)==5){
  auto h=source(p.x,p.z);p.dh=p.h-h-unsharp(p.x,p.z,h);peaks.push_back(p);
  printf("Anchor %.1f %.1f original %.1f, correction %.1f\n",p.x,p.z,h,p.dh);
 }
 for(int i=0;i<W;i++){
  float s=i-768,ex=max(0.f,abs(s)-490);
  X[i]=s*2.4f+copysignf(ex*ex*(.018f+.00067f*ex),s);
 }
 for(int j=0;j<H;j++){
  float s=j-1184,ex=max(0.f,s>0?s-340:-s-860);
  Z[j]=s*2.4f+copysignf(ex*ex*(.022f+.00082f*ex),s);
 }
 for(auto &s:reserved)protect(s.first,s.second,3.82f,2.75f);
 copy(preserved,preserved+N,trailMask);
 for(auto &s:reserved)protect(s.first,s.second,9.6f,15.1f);
 for(auto &s:path)protect(s.x,s.z,8.6f,7.4f);
 for(auto &p:peaks)protect(p.x,p.z,22,16);
 float pads[][3]={{-280.54f,-93.35f,11},{-285.5f,14,21},{-281.6f,51.25f,14},{-132.5f,323.15f,23},
 {118.61f,-163.99f,24},{116.4f,-1170,18},{121,-1265,13},{236.67f,262.75f,23},
 {303.89f,351.61f,11},{71,108,25},{34,476,28},{12,454,24}};
 for(auto &c:pads)protect(c[0],c[1],c[2],11.f);
 for(float z=0;z<246;z+=2)protect(westAxis(z),z,11,7);
 for(float z=244;z<385;z+=2)protect(gateAxis(z),z,10,8);
 // The independent chess-pavilion access is not part of the mapped 14 legs.
 // Preserve both shoulders and the entry/exit when sculpting its rock ribs.
 for(float z=275;z<354;z+=1.5f)protect(chessAxis(z),z,8.6f,6.7f);
 parallel(shape);copy(Y,Y+N,oldY);parallel(relief);
 catchments();parallel(bake);parallel(canopyShade);
 auto layer=fopen("data/weather.bin","wb");
 if(!layer||fwrite(weather,4,N,layer)!=N)return 9;
 fclose(layer);
 auto out=fopen("data/field.bin","wb");
 fwrite(X,4,W,out);fwrite(Z,4,H,out);
 vector<int16_t> q(N);
 for(int i=0;i<N;i++)q[i]=roundf(Y[i]*10);
 fwrite(q.data(),2,N,out);
 for(int i=0;i<N;i++)fputc(roundf(255*tree[i]),out);
 fwrite(sun,4,N,out);fclose(out);
}
