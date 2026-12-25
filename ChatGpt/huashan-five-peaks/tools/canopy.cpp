// Seamless plan view of a mixed conifer / shrub canopy for the ground under
// the modelled trees and the distant hills. R stores ambient shade and local
// pigmentation. GB store normals for directional lighting at all three times.
#include <cstdio>
#include <cstdint>
#include <cmath>
#include <algorithm>
using namespace std;
constexpr int S=1536,N=S*S;
float heightMap[N],luma[N],normalX[N],normalZ[N];
uint8_t pixels[N*3];
int at(int x,int z){return ((x+8*S)%S)+((z+8*S)%S)*S;}
uint32_t seed=5738531u;
float rnd(){seed=seed*1664525+1013904223;return float(seed>>8)/16777216.f;}
float range(float a,float b){return a+(b-a)*rnd();}
float unit(float x){return clamp(x,0.f,1.f);}
float sq(float x){return x*x;}
void tuft(float x,float y,float z,float rx,float ry,float rz,float albedo){
 for(int v=int(floorf(z-rz));v<=ceilf(z+rz);v++){
  float dz=(v-z)/rz;
  for(int u=int(floorf(x-rx));u<=ceilf(x+rx);u++){
   float dx=(u-x)/rx,t=1.f-dx*dx-dz*dz;
   if(t<=0)continue;
   int k=at(u,v);
   float h=y+ry*sqrtf(t);
   if(h<heightMap[k])continue;
   heightMap[k]=h;luma[k]=albedo*range(.891f,1.139f);
   normalX[k]=dx;normalZ[k]=dz;
  }
 }
}
void shrub(float x,float z,float r,float top,float albedo){
 float yaw=range(-3.14f,3.14f),rx=r*range(.73f,1.26f),rz=r*range(.74f,1.21f);
 float branchHeight=range(.36f,.89f);
 int n=int(11+r*.55f);
 for(int i=0;i<n;i++){
  float a=yaw+2.4f*i+range(-.33f,.33f),u=sqrtf(rnd());
  float rad=range(.21f,.417f)*r;
  float p=x+cosf(a)*u*rx,q=z+sinf(a)*u*rz;
  float y=top-r*(u*u*branchHeight+.07f)+rad*range(-.71f,.69f);
  float brightness=albedo*range(.719f,1.186f)*(1.17f-u*.22f);
  tuft(p,y,q,rad,rad*.76f,rad*.94f,brightness*.783f);
  for(int j=0;j<12;j++){
   float b=j*2.4f+a,t=sqrtf(rnd()),d=rad*range(.183f,.465f);
   tuft(p+cosf(b)*t*rad,y+rad*(.79f-.41f*t*t)+d*range(-.49f,.63f),q+sinf(b)*t*rad,
        d,d*range(.62f,1.3f),d*.96f,brightness*range(.87f,1.09f));
  }
 }
}
int main(int argc,char**argv){
 if(argc!=2)return 1;
 for(int i=0;i<N;i++){heightMap[i]=range(1,4);luma[i]=range(.33f,.71f);}
 for(int i=0;i<8400;i++){
  float r=range(5.f,17.f);
  shrub(rnd()*S,rnd()*S,r,.93f*r,range(.65f,1.06f));
 }
 for(int i=0;i<1270;i++){
  float r=range(13.f,33.f);
  shrub(rnd()*S,rnd()*S,r,r*range(.911f,1.54f),range(.743f,1.18f));
 }
 for(int z=0;z<S;z++)for(int x=0;x<S;x++){
  int k=at(x,z);
  float occ=0,gx=0,gz=0;
  for(int j=0;j<8;j++){
   float a=j*.785398f;
   float dx=cosf(a),dz=sinf(a),horizon=-1.f;
   for(float r:{2.f,5.f,11.f,23.f,42.f,74.f}){
    float h=heightMap[at(roundf(x+r*dx),roundf(z+r*dz))]-heightMap[k];
    float g=h/r;
    horizon=max(g,horizon);
   }
   float f=horizon/sqrtf(1+horizon*horizon);
   occ+=max(0.f,f);gx-=f*dx;gz-=f*dz;
  }
  float shade=(.853f-.083f*occ)*(.75f+.25f*unit(heightMap[k]/30.f));
  gx=gx*.31f+normalX[k]*.47f;gz=gz*.31f+normalZ[k]*.47f;
  float norm=.485f/sqrtf(.373f+sq(gx)+sq(gz));
  pixels[3*k]=roundf(unit(luma[k]*shade)*255);
  pixels[3*k+1]=roundf((.5f+norm*gx)*255);
  pixels[3*k+2]=roundf((.5f+norm*gz)*255);
 }
 auto out=fopen(argv[1],"wb");
 if(!out||fwrite(pixels,3,N,out)!=N)return 2;
 fclose(out);
}
