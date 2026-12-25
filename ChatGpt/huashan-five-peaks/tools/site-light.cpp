// Bake per-vertex hemispherical visibility by rasterising directional depth.
// Metres, local coordinates. Two-sided samples accommodate thin roof tiles,
// cloth, ironwork and irregular slabs. The GLB and browser use identical bytes.
#include <cstdint>
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <vector>
#include <thread>
#include <array>
using namespace std;
struct P {float x,y,z;};
struct Tri {uint32_t a,b,c;};
float dot(P a,P b){return a.x*b.x+a.y*b.y+a.z*b.z;}
P sub(P a,P b){return {a.x-b.x,a.y-b.y,a.z-b.z};}
constexpr int sampleCount=56,threads=6;
struct Sum {float up=0,down=0,totalUp=.001f,totalDown=.001f;};
int main(){
 uint32_t nv,nt;
 if(fread(&nv,4,1,stdin)!=1||fread(&nt,4,1,stdin)!=1||!nt||!nv)return 1;
 vector<P> p(nv),n(nv);vector<Tri> tri(nt);
 if(fread(p.data(),12,nv,stdin)!=nv||fread(n.data(),12,nv,stdin)!=nv||fread(tri.data(),12,nt,stdin)!=nt)return 2;
 P lo=p[0],hi=p[0];
 for(P v:p){
  lo={min(lo.x,v.x),min(lo.y,v.y),min(lo.z,v.z)};
  hi={max(hi.x,v.x),max(hi.y,v.y),max(hi.z,v.z)};
 }
 P dim=sub(hi,lo),ctr={(hi.x+lo.x)*.5f,(hi.y+lo.y)*.5f,(hi.z+lo.z)*.5f};
 float bounds=sqrtf(dot(dim,dim));
 int res=clamp(int(bounds*36.f),256,1024);
 float k=(res-4)/bounds;
 array<vector<Sum>,threads> output;
 auto compute=[&](int worker){
  auto &o=output[worker];o.resize(nv);
  vector<float> zbuff(res*res);
  vector<P> proj(nv);
  for(int j=worker;j<sampleCount;j+=threads){
   fill(zbuff.begin(),zbuff.end(),-1e7f);
   float el=(float(j)+.5f)/sampleCount*1.72f-.72f;
   const float co=sqrtf(1-el*el),s=sinf(j*2.39996323f),c=cosf(j*2.39996323f);
   const P front={co*c,el,co*s},right={-s,0,c},up={-c*el,co,-s*el};
   for(unsigned i=0;i<nv;i++){
    auto u=sub(p[i],ctr);
    proj[i]={res*.5f+dot(u,right)*k,res*.5f+dot(u,up)*k,dot(u,front)};
   }
   for(auto t:tri){
    const P a=proj[t.a],b=proj[t.b],v=proj[t.c];
    const P u1=sub(b,a),u2=sub(v,a);
    const float den=u1.x*u2.y-u1.y*u2.x;
    if(abs(den)<.002f)continue;
    int x0=max(0,(int)ceilf(min(a.x,min(b.x,v.x)))),x1=min(res-1,(int)max(a.x,max(b.x,v.x)));
    int y0=max(0,(int)ceilf(min(a.y,min(b.y,v.y)))),y1=min(res-1,(int)max(a.y,max(b.y,v.y)));
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
     float du=((x-a.x)*u2.y-(y-a.y)*u2.x)/den;
     if(du<0||du>1)continue;
     float dv=(u1.x*(y-a.y)-u1.y*(x-a.x))/den;
     if(dv<0||du+dv>1)continue;
     float &z=zbuff[y*res+x];z=max(z,a.z+u1.z*du+u2.z*dv);
    }
   }
   for(unsigned i=0;i<nv;i++){
    const P a=proj[i];
    int x=lroundf(a.x),y=lroundf(a.y);
    float d=dot(n[i],front);
    const float cost=abs(d),weight=(.75f+.25f*el)*(.14f+.86f*cost);
    const float bias=.0027f+1.f/k*(.13f+.54f/(.14f+cost));
    const float gap=zbuff[x+y*res]-a.z;
    const float shadow=gap>bias?1.f/(1.f+gap*.28f):0.f;
    Sum &q=o[i];
    if(d>=0){q.up+=weight*shadow;q.totalUp+=weight;}
    else{q.down+=weight*shadow;q.totalDown+=weight;}
   }
  }
 };
 vector<thread> jobs;
 for(int k=0;k<threads;k++)jobs.emplace_back(compute,k);
 for(auto &t:jobs)t.join();
 vector<uint8_t> result(nv);
 for(unsigned i=0;i<nv;i++){
  Sum t;
  for(auto &o:output){const Sum s=o[i];t.up+=s.up;t.down+=s.down;t.totalUp+=s.totalUp;t.totalDown+=s.totalDown;}
  float a=t.up/t.totalUp,b=t.down/t.totalDown;
  float shade=.86f*min(a,b)+.14f*max(a,b);
  result[i]=lroundf(255*clamp(1.055f-.88f*shade,.364f,1.f));
 }
 return fwrite(result.data(),1,nv,stdout)==nv?0:3;
}

