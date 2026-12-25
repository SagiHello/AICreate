// Periodic granite wall. R is display-space reflectance, GB are the two
// signed components of a surface gradient (positive u right, positive v up).
// A separate metre-scale triplanar layer supplies real mineral grains.
// Compile with c++ -O3 -std=c++17. No downloaded photographs are baked in.
#include <algorithm>
#include <vector>
#include <cmath>
#include <cstdint>
#include <cstdio>
using namespace std;
const int S=2048,N=S*S;
float slope[N],tone[N],drip[N],cut[N],lift[N];
unsigned char pixels[3*N];
float sat(float v){return clamp(v,0.f,1.f);}
float ease(float a){a=sat(a);return a*a*(3-2*a);}
float sq(float x){return x*x;}
float lerp(float a,float b,float t){return a+(b-a)*t;}
uint32_t mixHash(uint32_t x){
 x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;return x^(x>>16);
}
float graniteHash(int x,int y,int seed){
 return (mixHash(uint32_t(x)*340573u+uint32_t(y)*3483481u+seed*718331u)>>8)*(1.f/16777216.f);
}
uint32_t seed=781748;
float randf(){seed=seed*1664525+1013904223;return (seed>>8)*(1.f/16777216.f);}
float range(float a,float b){return lerp(a,b,randf());}
int index(int x,int y){return (y&(S-1))*S+(x&(S-1));}
// Periodic value noise. Non-integral offsets are allowed across an edge.
float noise(float x,float y,int nx,int ny,int seed){
 x*=float(nx)/S;y*=float(ny)/S;
 int i=int(floorf(x)),j=int(floorf(y));
 float u=ease(x-i),v=ease(y-j);
 int l=(i+nx*8)%nx,t=(j+ny*8)%ny,r=(l+1)%nx,b=(t+1)%ny;
 return lerp(lerp(graniteHash(l,t,seed),graniteHash(r,t,seed),u),lerp(graniteHash(l,b,seed),graniteHash(r,b,seed),u),v)-.5f;
}
void surface(){
 for(int y=0;y<S;y++)for(int x=0;x<S;x++){
  int k=index(x,y);
  float warp=6.2f*noise(x,y,6,4,73)+1.2f*noise(x,y,39,18,97)+.9f*noise(x,y,193,68,2);
  float u=x+warp,v=y+3.f*noise(x,y,17,14,551);
  float cliff=noise(u,v,9,5,22),grain=noise(u,v,53,18,94);
  float plane=noise(u,v,21,9,36)*.58f+cliff*.42f;
  float grit=noise(u,v,257,168,3)*.41f+noise(u,v,682,591,9)*.37f+noise(u,v,1363,1108,35)*.22f;
  float wet=noise(u,v,55,3,16)*.37f+noise(u,v,163,6,5)*.3f+
            noise(u,v,451,9,85)*.2f+noise(u,v,1120,23,11)*.13f;
  float sheet=noise(u,v,134,77,7)+.52f*noise(u,v,71,82,124)+grit;
  slope[k]=plane*14.f+grain*3.74f+sheet*.41f+grit*.21f+.86f*wet;
  tone[k]=.735f+plane*.155f+grain*.061f+.031f*sheet+grit*.134f-.073f*ease((wet-.007f)*5.27f);
  drip[k]=.69f*wet+.23f*grain+.19f*grit;
 }
}
// Runnels beginning on a wet ledge. Vary the persistence of individual filaments.
// The fractional head and foot tapers keep most of the face free of dark lines.
void runoff(float x,float y,float len,float width,float density,float drift){
 float phase=range(0.f,9.f),fade=range(.5f,.98f);
 for(int i=0;i<len;i++){
  float t=i/len;
  float axis=x+drift*i+.69f*sinf(t*6.65f+phase)+.43f*sinf(t*21.f+phase);
  float band=width*(.69f+.36f*sinf(t*4.f+phase)+.27f*sinf(t*13.f));
  float strength=ease(t*9)*ease((1-t)*3.1f)*density*(.835f+.165f*sinf(phase+8.1f*t))*fade;
  for(int a=floorf(axis-2*band);a<=ceilf(axis+2*band);a++){
   int k=index(a,int(y)+i);
   float r=(a-axis)/max(.51f,band);
   float streak=expf(-r*r*1.68f)*strength*clamp(.79f+drip[k]*2.57f,.12f,1.52f);
   tone[k]*=1-sat(streak*.67f);
   slope[k]-=streak*.42f;
  }
 }
}
void weather(){
 for(int l=0;l<57;l++){
  float x=randf()*S,y=randf()*S;
  float span=range(128.f,1335.f),size=range(3.f,49.f);
  float drift=range(-.023f,.022f);
  runoff(x,y,span,size*1.83f,range(.14f,.43f),drift);
  int m=int(range(3,17));
  for(int j=0;j<m;j++){
   float d=(randf()+randf()-1)*size*1.59f;
   float w=.55f+powf(randf(),3.f)*size*.22f;
   runoff(x+d,y+range(-.15f,.25f)*span,span*range(.34f,1.23f),w,range(.17f,.78f),drift+range(-.013f,.013f));
  }
 }
}
// A joint is a broken line. Major joints terminate in finer splits, while
// weaker cross joints have a different inclination. A damaged lip on one
// side breaks the otherwise symmetric profile of each fissure.
void fracture(float x,float y,float angle,float length,float width,float darkness,int level){
 int pieces=max(3,int(length/range(26.f,78.f)));
 float step=length/pieces,err=0,sign=randf()<.5f?-1.f:1.f;
 float twist=range(-.21f,.21f),phase=range(0,6.28f);
 for(int j=0;j<pieces;j++){
  float t=float(j)/pieces;
  err=err*.61f+range(-.082f,.082f)+(randf()<.058f?range(-.28f,.28f):0);
  float a=angle+err+twist*(t-.5f);
  float dx=cosf(a),dy=sinf(a),span=step*range(.62f,1.4f);
  float ex=x+dx*span,ey=y+dy*span;
  float limit=width*6.f+4.f;
  for(int b=floorf(min(y,ey)-limit);b<=ceilf(max(y,ey)+limit);b++){
   for(int u=floorf(min(x,ex)-limit);u<=ceilf(max(x,ex)+limit);u++){
    float seg=clamp((u-x)*dx+(b-y)*dy,0.f,span);
    float uu=u-x-seg*dx,vv=b-y-seg*dy;
    float r=uu*uu+vv*vv;
    if(r>limit*limit)continue;
    int k=index(u,b);
    float s=sqrtf(r)*copysignf(sign,(uu*dy-vv*dx)*sign);
    float q=t+seg/(pieces*span);
    float alpha=ease(q*8.4f)*ease((1-q)*7.1f);
    float gap=.82f+.26f*cosf(q*23.f+phase)+.371f*sinf(q*7.f)+drip[k]*.78f;
    float w=max(.27f,width*(.44f+.59f*alpha)*gap);
    float chip=noise(u,b,368,349,29)+.57f*noise(u,b,917,683,77);
    s+=chip*(.74f+min(1.21f,w*.27f));
    float core=1-ease((abs(s)-w*.34f+.43f)/(1.07f+w*.43f));
    float recess=expf(-abs(s)/max(.45f,1.48f*w));
    float eroded=expf(-abs(s-w*1.57f)/max(.42f,w*.84f));
    float edge=eroded*(.75f+.54f*chip+.21f*sinf(q*53.f+phase));
    float dark=sat((.78f*core+.59f*recess)*darkness*alpha);
    cut[k]=max(cut[k],dark);
    lift[k]=max(lift[k],edge*alpha*darkness*(.67f+.5f*gap));
    float depth=(core*.42f+recess*.81f+expf(-abs(s)/(2.2f*w))*.27f)*min(5.f,width);
    slope[k]-=.52f*alpha*depth;
   }
  }
  if(level&&randf()<.131f){
   float branch=range(.14f,.48f)*(randf()<.5f?-1.f:1.f);
   fracture(ex,ey,a+branch,min(330.f,length*range(.086f,.48f)),width*.4f,darkness*.76f,level-1);
  }
  x=ex;y=ey;
 }
}
void breaks(){
 for(int i=0;i<24;i++){
  float x=randf()*S,y=randf()*S;
  float a=1.589f+range(-.145f,.115f);
  fracture(x,y,a,range(470.f,1915.f),range(1.32f,5.48f),range(.741f,.988f),1);
  if(randf()<.623f)fracture(x+range(-22.f,26.f),y+range(-62,71),a+range(-.04f,.04f),
                            range(217.f,1218.f),range(.58f,1.97f),.74f,0);
 }
 for(int i=0;i<37;i++)
  fracture(randf()*S,randf()*S,range(.941f,1.28f),range(64,640),range(.57f,2.06f),range(.37f,.68f),1);
 for(int i=0;i<70;i++)
  fracture(randf()*S,randf()*S,range(-.298f,.174f),range(34,409),range(.53f,1.88f),range(.38f,.79f),0);
 for(int i=0;i<773;i++)
  fracture(randf()*S,randf()*S,range(-2,2),range(10,182),range(.25f,.92f),range(.13f,.591f),0);
}
int main(int argc,char**argv){
 if(argc!=2)return 1;
 surface();weather();breaks();
 auto h=[](int i){return slope[i]+.78f*lift[i];};
 for(int y=0;y<S;y++)for(int x=0;x<S;x++){
  int k=index(x,y);
  float r=tone[k]*(1-cut[k]*.886f)+.178f*lift[k];
  float du=.61f*(h(index(x-1,y))-h(index(x+1,y)));
  float dv=.61f*(h(index(x,y+1))-h(index(x,y-1)));
  float scale=.49f/sqrtf(1.f+du*du+dv*dv);
  pixels[3*k]=roundf(255*sat(r));
  pixels[3*k+1]=roundf(255*(.5f+scale*du));
  pixels[3*k+2]=roundf(255*(.5f+scale*dv));
 }
 auto output=fopen(argv[1],"wb");
 if(!output||fwrite(pixels,3,N,output)!=N)return 2;
 fclose(output);
}
