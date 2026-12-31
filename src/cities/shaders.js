// Every shader of the city stage. One lighting model for all cities; each city only sets uniforms.
export const COMMON = `#version 300 es
precision highp float; precision highp sampler2DShadow;
uniform vec3 uCam, uKeyDir, uKeyCol, uKeyGlow, uZenith, uMid, uHorizon, uCityGlow, uAmbLow, uAmbHigh, uFlood;
uniform float uTime, uFogD, uFogH, uStars, uAurora, uKeySize, uCloud, uCloudScale, uSnow, uToon, uPower, uClock, uRetro, uSkyH, uSun;
uniform vec3 uCloudLit, uCloudDark, uFogTint, uDisc, uSunA, uSunB;
uniform vec4 uAuroraA, uAuroraB;
uniform sampler2D uNoise;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
uniform vec4 uHero;uniform vec3 uLens;uniform vec3 uFwd;uniform float uFocus;
float coc(vec3 p){
  // Inside the monument's own footprint everything is sharp. Outside, blur grows with depth first and sideways second.
  float dz=dot(p-uCam,uFwd)-uFocus;vec2 q=p.xz-uHero.xy;
  float out_=max(length(q)-uHero.z,0.);float side=smoothstep(0.,uHero.w,out_);
  float far=clamp(dz/uLens.x,0.,1.),near=clamp(-(dz+uHero.z)/uLens.y,0.,1.);
  float c=near>0.?-near:far;float s=sign(dz);
  c+=(c<0.?-1.:1.)*uLens.z*side*(1.-abs(c));return clamp(c*smoothstep(0.,14.,out_),-1.,1.);
}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/256.,0.).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float fbm3(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.)*uSkyH;
  vec3 c=mix(uHorizon,uMid,smoothstep(0.,.3,h));c=mix(c,uZenith,smoothstep(.16,.8,h));
  float s=max(dot(d,uKeyDir),0.);
  c+=uKeyGlow*(pow(s,5.)*.22+pow(s,28.)*.4);
  c+=uCityGlow*exp(-max(d.y,0.)*9.);
  return c;
}
vec3 fogged(vec3 c,vec3 wp){
  vec3 v=wp-uCam;float L=length(v);vec3 d=v/L;float k=uFogH;float dy=abs(d.y)<1e-3?1e-3:d.y;
  float f=uFogD*exp(-max(uCam.y,0.)*k)*(1.-exp(-L*dy*k))/(dy*k);
  float a=1.-exp(-max(f,0.));
  vec3 fc=skyBase(normalize(vec3(d.x,max(d.y,.03),d.z)))*uFogTint;
  return mix(c,fc,clamp(a,0.,1.));
}`;

export const SKY_FN = `
uniform sampler2D uLayer;uniform vec2 uFull;
vec3 aurora(vec3 rd,vec2 frag){
  if(rd.y<.015||uAurora<=0.)return vec3(0.);
  vec3 acc=vec3(0.);float di=.35+.3*h21(frag);
  const int N=34;
  for(int i=0;i<N;i++){
    float k=(float(i)+di)/float(N);
    float H=1.+k*1.5;
    vec2 p=rd.xz*(H/(rd.y+.1));
    vec2 q=p*vec2(.20,.30)+vec2(uTime*.008,5.3);
    q+=.42*vec2(vn(p*.45+uTime*.019),vn(p*.62+17.-uTime*.023))+.10*vn(p*1.9+uTime*.05);
    float w=vn(q);
    float a=exp(-pow((w-.60)/.030,2.))+.7*exp(-pow((w-.42)/.022,2.))+.10*smoothstep(.3,.6,w);
    float ray=.22+1.55*pow(vn(p*vec2(7.,3.)+vec2(uTime*.11,0.)),1.8);
    float prof=smoothstep(0.,.035,k)*(exp(-k*5.5)+.22*exp(-k*1.7));
    vec3 col=mix(uAuroraA.rgb,uAuroraB.rgb,smoothstep(.12,.75,k));
    acc+=col*a*ray*prof;
  }
  return acc/float(N)*uAurora*smoothstep(.015,.16,rd.y)*(1.-smoothstep(.75,1.,rd.y)*.6);
}
vec3 skyFull(vec3 rd,vec2 frag){
  vec3 c=skyBase(rd);
  if(uToon>.5){
    float s=max(dot(rd,uDisc),0.);
    float an=atan(rd.x-uDisc.x,rd.y-uDisc.y);
    float rays=step(.5,fract(an*8./6.28318+uTime*.012));
    c=mix(uHorizon,uZenith,smoothstep(.0,.55,rd.y));
    c=mix(c,c*1.10+.02,rays*smoothstep(.35,.95,s));
    float r=length(rd-uDisc)/uKeySize;
    c=mix(c,vec3(1.,.95,.62),(1.-smoothstep(1.32,1.34,r))*.55);
    c=mix(c,uKeyGlow,1.-smoothstep(.98,1.,r));
    return c;
  }
  if(uStars>0.&&rd.y>0.){
    vec3 a=rd*170.;vec2 p=a.xz/(1.+rd.y)+vec2(40.);
    vec2 id=floor(p);vec2 o=h22(id)*.7+.15;float d=length(fract(p)-o);
    float m=pow(h21(id+7.),22.)*5.+step(.95,h21(id+3.))*.22;
    float tw=.75+.25*sin(uTime*(1.+3.*h21(id))+h21(id)*40.);
    c+=uStars*m*tw*smoothstep(.085,.0,d)*smoothstep(.02,.3,rd.y)*mix(vec3(1.,.85,.7),vec3(.75,.88,1.),h21(id+11.));
  }
  vec4 ly=uAurora>0.||uCloud>0.?texture(uLayer,frag/uFull):vec4(0.);
  float r=length(rd-uKeyDir)/uKeySize;
  if(uRetro>.5){
    // A striped sun for the neon district.
    float y=(rd.y-uKeyDir.y)/uKeySize;
    float band=smoothstep(.0,.06,sin(y*17.-uTime*.35)+.9+y*1.25);
    vec3 sun=mix(uSunA,uSunB,smoothstep(-.8,.9,y));
    c=mix(c,sun,(1.-smoothstep(.985,1.,r))*band*.92);
  }else if(uSun>.5){
    c+=uKeyGlow*(1.-smoothstep(.93,1.,r))*uSun;
  }else for(int i=0;i<(r<1.05?1:0);i++){ // a loop, because a plain branch still runs the crater noise everywhere
    float m=1.-smoothstep(.96,1.,r);
    vec3 q=(rd-uKeyDir)/uKeySize;
    float z=sqrt(max(1.-r*r,0.));
    float cr=fbm(q.xy*2.4+11.)*.7+fbm(q.xy*6.+3.)*.3;
    vec3 moon=uKeyGlow*(1.35+.8*z)*mix(.55,1.12,smoothstep(.32,.62,cr));
    c=mix(c,moon*4.,m);
  }
  return c*(1.-ly.a)+ly.rgb;
}
// Aurora and clouds are soft, so they are drawn small and laid over the sharp stars and sun.
vec4 skyLayer(vec3 rd,vec2 frag){
  vec3 c=aurora(rd,frag);float a=0.;
  if(uCloud>0.&&rd.y>.0){
    vec2 p=rd.xz/(rd.y+.11)*uCloudScale+vec2(uTime*.006,uTime*.002);
    float b=fbm(p+.8*vn(p*.6));
    float d=smoothstep(1.-uCloud,1.35-uCloud,b*1.35);
    vec2 kd=normalize(uKeyDir.xz+1e-4)*.16;
    float b2=fbm(p+kd+.8*vn((p+kd)*.6));
    float s=max(dot(rd,uKeyDir),0.);
    float lit=clamp(.45+(b-b2)*3.6,0.,1.);
    vec3 cc=mix(uCloudDark,uCloudLit,lit);
    cc+=uKeyGlow*pow(s,9.)*(1.-d*.65)*.9+uCityGlow*.7*exp(-rd.y*5.);
    a=d*smoothstep(.0,.13,rd.y)*.94;c=mix(c,cc,a);
  }
  return vec4(c,a);
}`;

export const QUAD_VS = `#version 300 es
out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,.99999,1.);}`;

export const SKY_FS = COMMON + SKY_FN + `
in vec2 vUv;out vec4 o;uniform mat4 uInvVP;uniform float uMirror,uSkyCoc;
void main(){
  vec4 a=uInvVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);
  if(uMirror>.5)d.y=abs(d.y);
  o=vec4(skyFull(d,gl_FragCoord.xy),uToon>.5?0.:uSkyCoc);
}`;

export const LAYER_FS = COMMON + SKY_FN + `
in vec2 vUv;out vec4 o;uniform mat4 uInvVP;uniform float uMirror;
void main(){vec4 a=uInvVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);if(uMirror>.5)d.y=abs(d.y);o=skyLayer(d,gl_FragCoord.xy);}`;

export const CITY_VS = COMMON + `
layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNor;layout(location=2)in vec4 aCol;layout(location=3)in vec2 aUv;layout(location=4)in vec4 aMat;
uniform mat4 uVP,uModel;uniform float uSway;invariant gl_Position;
out vec3 vP,vN;out vec4 vC,vM;out vec2 vUv;
void main(){
  vec4 p=uModel*vec4(aPos,1.);
  if(aMat.x>6.5&&aMat.x<7.5){float k=aUv.y;p.x+=sin(uTime*1.3+aMat.y*40.+p.y*.15)*k*uSway;p.z+=cos(uTime*1.1+aMat.y*23.)*k*uSway*.6;}
  vP=p.xyz;vN=mat3(uModel)*aNor;vC=aCol;vM=aMat;vUv=aUv;gl_Position=uVP*p;
}`;

export const CITY_FS = COMMON + `
in vec3 vP,vN;in vec4 vC,vM;in vec2 vUv;out vec4 o;
uniform sampler2D uLight,uHeight;uniform sampler2DShadow uShadow;uniform mat4 uShadowVP;
uniform float uSpan,uLampH,uGroundY,uClip,uAO,uReveal,uAdd,uExtra;uniform vec3 uOrigin,uLed1,uLed2,uLed3,uFloodDir;
float shadow(vec3 p,vec3 n){
  vec4 s=uShadowVP*vec4(p+n*.6,1.);vec3 q=s.xyz/s.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;
  float r=0.;for(int i=0;i<4;i++)r+=texture(uShadow,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0009,q.z-.0012));return r*.25;
}
float boxAA(vec2 f,vec2 a,vec2 b,vec2 w){vec2 s=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return s.x*s.y;}
// The wave of lights that switches the city on as the camera arrives.
float powered(vec3 p,float r){return smoothstep(0.,.05,uPower*1.25-r*.35-length(p.xz-uOrigin.xz)/900.);}
vec3 warm(float h){return h<.78?mix(vec3(1.,.42,.10),vec3(1.,.62,.24),h/.78):h<.93?vec3(1.,.78,.48):vec3(.42,.66,1.);}
void main(){
  if(vP.y<uClip)discard;
  vec3 N=normalize(vN),V=normalize(uCam-vP);vec3 alb=vC.rgb,em=vec3(0.);float t=vM.x,seed=vM.y;float spec=0.,gloss=0.;
  vec2 fw=fwidth(vUv);
  vec2 gp=abs(N.y)>.7?vP.xz:vec2(vP.x*.8+vP.z,vP.y);float grain=.6*vn(gp*1.3)+.4*vn(gp*vec2(4.1,3.3));
  if(uToon<.5)alb*=.86+.28*grain;
  if(t<.5){em=alb*vC.a*uPower;}
  else if(t<1.5){ // curtain wall: runs of lit offices behind glass
    vec2 id=floor(vUv),f=fract(vUv);float far=smoothstep(.3,.95,max(fw.x,fw.y));
    float run=h21(vec2(floor(vUv.x/3.)+seed*91.,id.y*1.7+seed*37.));float one=h21(id+seed*113.);
    float on=step(1.-vM.z,run*.65+one*.35)*powered(vP,h21(id*.7+seed*5.));
    float win=boxAA(f,vec2(.06,.16),vec2(.94,.90),fw*.7);
    vec3 w=warm(h21(vec2(id.y,seed*71.))*.95)*(.22+1.0*one*one)*(.75+.5*f.y);
    vec3 avg=warm(.5)*vM.z*.42*powered(vP,.5);
    em=mix(win*on*w,avg,far)*vC.a;
    alb*=mix(1.-win*.55,.7,far);gloss=mix(win,.6,far);spec=1.;
  }
  else if(t<2.5){ // masonry with punched windows; row zero is shopfronts
    vec2 id=floor(vUv),f=fract(vUv);float far=smoothstep(.34,1.,max(fw.x,fw.y));
    float hh=h21(id+seed*57.);bool shop=id.y<.5&&vC.a>.5;
    vec2 a=shop?vec2(.10,.06):vec2(.27,.20),b=shop?vec2(.90,.76):vec2(.73,.80);
    float win=boxAA(f,a,b,fw*.7);
    float fr=boxAA(f,a-.055,b+vec2(.055,.075),fw*.7);
    float bars=shop?1.:1.-.75*(1.-smoothstep(.018,.018+fw.x,abs(f.x-.5)))-.6*(1.-smoothstep(.016,.016+fw.y,abs(f.y-.58)));
    float on=(shop?step(.2,hh):step(1.-vM.z,hh))*powered(vP,h21(id+seed*9.));
    float k=h21(id*1.3+seed*19.);
    vec3 w=warm(k*.93)*(shop?1.15:.28+.95*k)*(.55+.8*f.y);
    alb=mix(alb,min(alb*1.32+.02,1.),(fr-win)*(1.-far));
    alb=mix(alb,vec3(.035,.045,.06),win*(1.-far));
    alb*=1.-.22*(1.-smoothstep(.0,.05,f.y))*(1.-far);
    em=mix(win*max(bars,.15)*on*w,warm(.45)*(shop?.8:vM.z*.17)*powered(vP,.5),far);
    gloss=win*(1.-far)*.8;spec=win;
  }
  else if(t<3.5){ // lamps, signs, hot trims
    float pulse=vM.z>0.?.72+.28*sin(uTime*vM.z+seed*30.):1.;em=vC.rgb*vC.a*pulse*powered(vP,seed);alb*=.2;
  }
  else if(t<4.5){spec=1.;gloss=.75;em=alb*vC.a*uPower;} // metal and glass
  else if(t<5.5){ // paving: kerbs, joints and a trace of damp
    float j=max(smoothstep(.06,.0,abs(fract(vP.x*.25)-.5)*4.),smoothstep(.06,.0,abs(fract(vP.z*.25)-.5)*4.));
    alb*=.85+.3*fbm3(vP.xz*.35)-.12*j*(1.-smoothstep(60.,160.,length(uCam-vP)));gloss=.25;spec=.4;
  }
  else if(t<6.5){ // LED skin: slow colour waves over a pixel grid
    vec2 id=floor(vUv),f=fract(vUv);float far=smoothstep(.3,.95,max(fw.x,fw.y));
    float wv=.5+.5*sin(id.y*.11-uTime*.8+seed*12.+sin(id.x*.21+uTime*.3)*1.4);
    float wv2=.5+.5*sin(id.y*.037+uTime*.33+seed*33.);
    vec3 c=mix(mix(uLed1,uLed2,wv),uLed3,wv2*.55);
    float px=boxAA(f,vec2(.14,.18),vec2(.86,.82),fw*.7);
    float am=.25+1.15*pow(wv,2.2)+.35*step(.93,h21(id+floor(uTime*1.5)*.37+seed));
    em=c*am*mix(px,.5,far)*vC.a*powered(vP,h11(seed*17.+id.y*.01));alb*=.35;gloss=.6;spec=1.;
  }
  else if(t<7.5){alb*=.7+.6*vn(vP.xz*1.7+vP.y);if(uToon>.5)alb=vC.rgb;} // leaves
  else if(t<8.5){ // dressed stone: courses, weathering under the ledges
    em=alb*vC.a*uPower;float cs=vP.y*.72;float jn=(1.-smoothstep(.0,.07+fwidth(cs),abs(fract(cs)-.5)*-1.+.5))*(1.-smoothstep(.2,.6,fwidth(cs)));
    float bl=h21(vec2(floor(cs),floor((vP.x+vP.z)*.32+.5*mod(floor(cs),2.))));
    alb*=(1.-.16*jn)*(.93+.12*bl)*(.86+.2*fbm3(vec2((vP.x+vP.z)*.22,vP.y*.045)));} // plain stone, floodlit through vM.w
  else if(t<9.5){ // clock face, keeping the player's own time
    vec2 p=vUv*2.-1.;float r=length(p);float an=atan(p.x,p.y);
    float face=1.-smoothstep(.93,.96,r);float ring=smoothstep(.02,.0,abs(r-.9)-.012)+smoothstep(.02,.0,abs(r-.66)-.006);
    float tick=smoothstep(.03,.0,abs(fract(an/6.28318*12.+.5)-.5)*r*.5-.012)*step(.68,r)*step(r,.86);
    float hm=uClock/60.*6.28318,hh=uClock/720.*6.28318;
    vec2 dm=vec2(sin(hm),cos(hm)),dh=vec2(sin(hh),cos(hh));
    float a=dot(p,dm),b=dot(p,dh);
    float hands=max(smoothstep(.045,.02,length(p-dm*clamp(a,-.12,.80))),smoothstep(.065,.035,length(p-dh*clamp(b,-.1,.52))));
    float ink=clamp(ring+tick+hands,0.,1.);
    em=vec3(1.,.72,.34)*1.15*face*(1.-ink*.94)*(1.-.25*r)*uPower;alb=vec3(.1);
  }
  else if(t<10.5){ // sign boards: a column of glowing symbols : ball, diamond, arrows, star, rack
    vec2 g=vUv;vec2 id=floor(g),p=(fract(g)-.5)*2.;float n=h21(id+seed*77.),w=.13,d;
    if(n<.24){float r=length(p);d=min(abs(r-.58),max(r-.20,0.));}
    else if(n<.44)d=min(abs(abs(p.x)+abs(p.y)-.68)*.7,max(abs(p.x)+abs(p.y)-.2,0.));
    else if(n<.62)d=min(abs(p.y+.30-abs(p.x)*.8)*.78,abs(p.y-.22-abs(p.x)*.8)*.78)+max(abs(p.x)-.62,0.)*2.;
    else if(n<.80){float a=atan(p.x,p.y),k=.42+.24*cos(a*5.);d=abs(length(p)-k)*.8;}
    else d=max(max(p.y-.52,-.52-p.y),abs(p.x)-(p.y+.62)*.62)<0.?0.:1.;
    float st=smoothstep(w,w*.45,d);
    float far=smoothstep(.25,.7,max(fw.x,fw.y));
    em=vC.rgb*vC.a*mix(st+.05,.36,far)*(.9+.1*sin(uTime*2.+seed*20.))*powered(vP,seed);alb*=.05;
  }
  else if(t<11.5){ // hologram: scan lines, a bright rim, colours drifting along it
    float fr=pow(1.-abs(dot(N,V)),2.);float sc=.62+.38*sin(vP.y*3.2-uTime*3.);
    em=mix(vC.rgb,uLed2,.5+.5*sin(vP.y*.08+uTime*.7))*(fr*2.2+.10)*sc*vC.a*uPower;
    o=vec4(em*uAdd,0.);return;
  }
  else if(t<12.5){ // light beam, brightest at its root
    float e=pow(abs(dot(N,V)),2.2);float a=pow(clamp(1.-vUv.y,0.,1.),1.7)*e*(.75+.5*vn(vP.xy*.03+uTime*.15));
    o=vec4(vC.rgb*vC.a*a*uPower,0.);return;
  }
  else if(t<13.5){ // the hall's table under its lamp: the city's own cloth
    em=vC.rgb*vC.a*(.75+.5*vn(vUv*3.))*uPower;
  }
  if(uSnow>0.){float sn=uSnow*smoothstep(.42,.72,N.y+(grain-.5)*.35)*(t>12.6?0.:1.);alb=mix(alb,vec3(.80,.87,.97),sn);em*=1.-sn*.6*(t<2.5?0.:1.);}
  float ndl=dot(N,uKeyDir);
  float sh=ndl>0.||uToon>.5?shadow(vP,N):0.;
  if(uToon>.5){
    float b=smoothstep(.0,.03,min(ndl,sh*2.-1.+ndl*.0+step(.5,sh)*.0));b=min(step(.05,ndl),smoothstep(.45,.55,sh));
    vec3 c=mix(alb*uAmbLow,alb*uAmbHigh,b);c=mix(c,c*1.12+.03,step(.93,ndl)*b);
    vec3 col=mix(c,vC.rgb*1.05,clamp(vC.a,0.,1.)*step(2.5,t)*step(t,3.5));
    if(t>1.5&&t<2.5){vec2 f=fract(vUv);float w=boxAA(f,vec2(.28,.24),vec2(.72,.80),fw*.7);float fr=boxAA(f,vec2(.20,.16),vec2(.80,.88),fw*.7);col=mix(mix(col,vec3(1.,.99,.95),fr),mix(vec3(.45,.82,.98),vec3(.75,.94,1.),step(.5,f.x+f.y*.6-.3)),w);}
    vec3 qn=length(fwidth(vN))<2e-4?floor(N*4.+.5):vec3(9.);float id=h21(qn.xz+qn.y*7.3+floor(vC.rg*31.+.5)*1.7+floor(vC.b*31.+.5)*.37+seed*3.);
    col=mix(col,skyBase(normalize(vec3(-V.x,.04,-V.z))),(1.-exp(-length(uCam-vP)*uFogD))*.9);
    o=vec4(col,.1+.9*id);return;
  }
  float bh=texture(uHeight,(vP.xz+N.xz*5.)/uSpan+.5).r;
  float ao=1.-uAO*clamp((bh-vP.y)/34.,0.,1.);ao*=mix(1.,.72+.28*smoothstep(uGroundY,uGroundY+5.,vP.y),step(abs(N.y),.5));
  vec3 L=mix(uAmbLow,uAmbHigh,N.y*.5+.5)*ao+uKeyCol*max(ndl,0.)*sh;
  vec3 lm=texture(uLight,(vP.xz+N.xz*3.5)/uSpan+.5).rgb*exp(-max(vP.y-uGroundY,0.)/uLampH)*powered(vP,.3);
  L+=lm*(N.y>.4?1.:.85)+uFlood*vM.w*uPower*(.20+1.25*pow(clamp(dot(N,uFloodDir)*.5+.5,0.,1.),2.4));
  vec3 c=alb*L+em;
  if(spec>0.){
    vec3 R=reflect(-V,N);float F=.05+.95*pow(1.-max(dot(N,V),0.),5.);
    vec3 env=skyBase(normalize(vec3(R.x,abs(R.y)+.02,R.z)));
    c+=env*(F+.05)*gloss*ao*1.15+uKeyCol*pow(max(dot(R,uKeyDir),0.),90.)*gloss*sh*2.5;
  }
  if(uExtra>0.)c+=uLed1*uExtra*(pow(1.-max(dot(N,V),0.),3.)*.12+.035*max(N.y,0.)*alb);
  o=vec4(fogged(c,vP),coc(vP));
}`;

export const WATER_VS = COMMON + `
uniform mat4 uVP;uniform vec4 uRect;out vec3 vP;
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);vP=vec3(mix(uRect.x,uRect.z,p.x),0.,mix(uRect.y,uRect.w,p.y));gl_Position=uVP*vec4(vP,1.);}`;

export const WATER_FS = COMMON + `
in vec3 vP;out vec4 o;uniform sampler2D uRefl,uLight,uHeight;uniform vec2 uRes;uniform float uWave,uIce,uWet,uSpan,uReflect,uShoreZ;
uniform vec3 uDeep;uniform vec4 uBoat[3];
float H(vec2 p){float t=uTime;return vn(p*.05+vec2(t*.10,t*.05))*2.2+vn(p*.13+vec2(-t*.16,t*.11))+vn(p*.37+vec2(t*.22,t*.31))*.42+vn(p*.95+vec2(-t*.5,t*.42))*.17;}
float wake(vec2 p){
  float w=0.;for(int i=0;i<3;i++){vec4 b=uBoat[i];if(b.w<=0.)continue;vec2 d=p-b.xy;float ca=cos(b.z),sa=sin(b.z);vec2 q=vec2(d.x*ca+d.y*sa,-d.x*sa+d.y*ca);
  float back=-q.x;if(back>0.&&back<170.){float arm=abs(abs(q.y)-back*.21-b.w*.25);w+=exp(-arm*arm*.35)*exp(-back*.017);w+=.7*exp(-q.y*q.y*.09)*exp(-back*.03);}}
  return w;
}
void main(){
  vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 p=vP.xz;vec2 uv=gl_FragCoord.xy/uRes;
  if(uToon>.5){
    float shore=uShoreZ+7.*sin(p.x*.045)+3.*sin(p.x*.13+1.)+1.6*sin(uTime*.8+p.x*.03);
    float d=p.y-shore;
    vec3 c=mix(vec3(.36,.90,.90),vec3(.08,.60,.80),smoothstep(-4.,85.,d));
    c=mix(c,vec3(.05,.46,.72),step(.0,d-90.)*.45);
    float n=vn(p*vec2(.035,.10)+vec2(uTime*.10,uTime*.06));
    float ln=smoothstep(.035,.02,abs(n-.5))*step(.52,vn(p*.03+4.));
    c=mix(c,vec3(1.),ln*.75);
    float f1=smoothstep(1.3,.9,abs(d-3.)),f2=smoothstep(.9,.5,abs(d-10.+2.*sin(uTime*.8+p.x*.06)));
    c=mix(c,vec3(1.),max(f1,f2*.8));
    c+=.18*step(.965,vn(p*.7+uTime*.4))*step(.5,vn(p*.06));
    c=mix(c,skyBase(normalize(vec3(-V.x,.04,-V.z))),(1.-exp(-dist*uFogD))*.85);
    o=vec4(c,.05);return;
  }
  float wk=uWet>.5?0.:wake(p);
  float e=.35+dist*.004;float h0=H(p);vec2 g=vec2(H(p+vec2(e,0.))-h0,H(p+vec2(0.,e))-h0)/e;
  float amp=uWave;
  if(uWet>.5){
    float pud=smoothstep(.40,.62,fbm3(p*.045+3.));
    amp*=mix(1.,.12,pud);
    vec2 c2=floor(p*.55);vec2 rp=fract(p*.55)-h22(c2);float ph=fract(uTime*1.1+h21(c2));
    g+=normalize(rp+1e-3)*sin((length(rp)-ph*.8)*38.)*exp(-abs(length(rp)-ph*.8)*14.)*(1.-ph)*1.2*pud;
  }
  g=g*amp+wk*.12*vec2(sin(p.x*.8+uTime*2.),cos(p.y*.7-uTime*2.4));
  vec3 N=normalize(vec3(-g.x,1.,-g.y));
  float fall=1./(1.+dist*.006);
  vec3 r=vec3(0.);float ws=0.;
  for(int i=0;i<9;i++){
    float k=(float(i)-4.)/4.;vec2 j=vec2(vn(p*.6+float(i)*7.+uTime*.7)-.5,k);
    vec2 of=vec2(g.x*.055+j.x*.012*amp*4.,-abs(g.y)*.05+k*(.012+.10*amp)*(.6+.4*fall));
    float w=exp(-k*k*1.6);r+=min(texture(uRefl,clamp(uv+of,.002,.998)).rgb,vec3(14.))*w;ws+=w;
  }
  r/=ws;
  float F=mix(uReflect,1.,pow(1.-max(dot(N,V),0.),4.));
  vec3 lm=texture(uLight,p/uSpan+.5).rgb;
  vec3 base=uDeep;
  if(uWet>.5){
    float pud=smoothstep(.40,.62,fbm3(p*.045+3.));float as=.8+.4*vn(p*2.3);
    base=vec3(.020,.021,.032)*as+vec3(.03)*lm*as;
    F=mix(.16,.62,pud)*mix(1.,1.4,pow(1.-max(V.y,0.),4.));
  }else base+=lm*.035*uPower;
  vec3 c=mix(base,r,clamp(F,0.,1.));
  vec3 Hh=normalize(V+uKeyDir);vec3 N2=normalize(vec3(-g.x*2.2,1.,-g.y*2.2));
  c+=uKeyCol*pow(max(dot(N2,Hh),0.),340.)*7.*(uWet>.5?.0:1.);
  c+=(vec3(.30,.36,.42)*uAmbHigh*2.+lm*.2)*wk*smoothstep(.35,.75,vn(p*1.3+uTime*.6)+wk*.35);
  if(uIce>0.){
    // Pancake ice: rounded floes with raised, frosted rims, thinning out towards open water.
    vec2 q=p*.115+vec2(.25*sin(uTime*.05),.0);vec2 id=floor(q),f=fract(q);float d1=9.,d2=9.;vec2 bid;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 b=vec2(x,y);vec2 pt=b+.5+.36*sin(uTime*.12+6.28*h22(id+b))-f;float d=dot(pt,pt);if(d<d1){d2=d1;d1=d;bid=id+b;}else if(d<d2)d2=d;}
    float edge=sqrt(d2)-sqrt(d1);float keep=step(h21(bid+4.),uIce*smoothstep(.30,.62,fbm3(p*.012+1.7)));
    float ice=smoothstep(.07,.11,edge)*keep;float rim=smoothstep(.22,.09,edge)*ice;
    vec3 L=mix(uAmbLow,uAmbHigh,.95)+uKeyCol*max(uKeyDir.y,0.)+lm*.8*uPower;
    vec3 ic=mix(vec3(.55,.68,.80),vec3(.95,.98,1.),.3+.7*fbm3(p*.5))*(.95+1.1*rim)*L;
    c=mix(c,ic+r*.10,ice*.92);
  }
  o=vec4(fogged(c,vP),coc(vP));
}`;

export const SPRITE_VS = COMMON + `
layout(location=0)in vec4 aPS;layout(location=1)in vec4 aCK;
uniform mat4 uVP;uniform vec3 uRight,uUp;uniform float uMirror;out vec2 vQ;out vec4 vC;out float vF;out vec3 vP;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;
  vec3 c=aPS.xyz;float s=aPS.w;vec3 v=c-uCam;float L=length(v);
  vec3 up=uMirror>.5?vec3(uUp.x,-uUp.y,uUp.z):uUp;
  vec3 p=c+(uRight*q.x+up*q.y)*s;vP=c;
  vC=aCK;vF=exp(-L*uFogD*.55*exp(-max(uCam.y,0.)*uFogH));gl_Position=uVP*vec4(p,1.);
  gl_Position.z-=.0006*gl_Position.w*min(s,3.);
}`;
export const SPRITE_FS = COMMON + `
in vec2 vQ;in vec4 vC;in float vF;in vec3 vP;out vec4 o;uniform float uClip,uGate;
void main(){
  if(vP.y<uClip)discard;
  float r=length(vQ);if(r>1.)discard;float k=vC.a;float a;
  if(k<.5)a=pow(1.-r,3.)*.34+exp(-r*r*46.)*1.5;        // lamp with a halo
  else if(k<1.5)a=(1.-smoothstep(.82,1.,r))*(.55+.45*smoothstep(.45,.95,r)); // out-of-focus disc
  else if(k<2.5)a=exp(-r*r*5.);                          // soft puff
  else a=exp(-r*r*9.)*1.6;                               // spark
  o=vec4(vC.rgb*a*vF*mix(1.,uPower,uGate),0.);
}`;

export const FLAKE_VS = COMMON + `
uniform mat4 uVP;uniform vec3 uRight,uUp,uBox,uFall;uniform float uSize,uStreak,uSway;out vec2 vQ;out float vA;
void main(){
  float i=float(gl_InstanceID);vec3 r=vec3(h11(i*1.31+.1),h11(i*2.17+.7),h11(i*3.73+.3));
  vec3 p=r*uBox+uFall*uTime*(.6+.8*r.x);p.x+=sin(uTime*(.5+r.y)+r.z*30.)*uSway;p.z+=cos(uTime*(.4+r.x)+r.y*30.)*uSway;
  vec3 c0=uCam-uBox*.5;p=mod(p-c0,uBox)+c0;
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;float s=uSize*(.45+r.y*r.y*1.5);
  vec3 up=mix(uUp,normalize(uFall),step(1.01,uStreak));
  vec3 w=p+uRight*q.x*s+up*q.y*s*uStreak;float d=length(p-uCam);
  vA=smoothstep(3.,14.,d)*(1.-smoothstep(uBox.z*.33,uBox.z*.5,d))*(.4+.6*r.z)*step(.5,p.y);gl_Position=uVP*vec4(w,1.);
}`;
export const FLAKE_FS = `#version 300 es
precision highp float;in vec2 vQ;in float vA;out vec4 o;uniform vec3 uTint;void main(){float r=length(vQ);float a=smoothstep(1.,.15,r)*vA;o=vec4(uTint*a,0.);}`;

export const SHADOW_VS = `#version 300 es
layout(location=0)in vec3 aPos;uniform mat4 uVP,uModel;out float vY;void main(){vec4 p=uModel*vec4(aPos,1.);vY=p.y;gl_Position=uVP*p;}`;
export const SHADOW_FS = `#version 300 es
precision highp float;in float vY;out vec4 o;void main(){o=vec4(vY,0.,0.,1.);}`;

export const SPLAT_VS = `#version 300 es
layout(location=0)in vec4 aPR;layout(location=1)in vec3 aCol;uniform float uSpan;out vec2 vQ;out vec3 vC;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;vC=aCol*aPR.w;gl_Position=vec4((aPR.xy+q*aPR.z)/uSpan*2.,0.,1.);}`;
export const SPLAT_FS = `#version 300 es
precision highp float;in vec2 vQ;in vec3 vC;out vec4 o;void main(){float r=length(vQ);float a=max(1.-r,0.);o=vec4(vC*a*a/(.12+r*r*3.),0.);}`;

export const BLUR_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uDir;
void main(){vec4 s=vec4(0.);float w=0.;for(int i=-8;i<=8;i++){float g=exp(-float(i*i)/28.);s+=texture(uTex,vUv+uDir*float(i))*g;w+=g;}o=s/w;}`;
export const DOWN_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uFirst,uKnee;
vec3 t(vec2 d){return texture(uTex,vUv+d*uPx).rgb;}float k(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b)));}
void main(){
  vec3 a=t(vec2(-1,-1)),b=t(vec2(1,-1)),c=t(vec2(-1,1)),d=t(vec2(1,1)),e=t(vec2(0.));
  vec3 r;if(uFirst>.5){a=min(a,vec3(30.));b=min(b,vec3(30.));c=min(c,vec3(30.));d=min(d,vec3(30.));e=min(e,vec3(30.));
    float wa=k(a),wb=k(b),wc=k(c),wd=k(d),we=k(e)*2.;r=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);
    float l=max(r.r,max(r.g,r.b));r*=smoothstep(uKnee*.4,uKnee*1.8,l);
  }else r=(a+b+c+d)*.1875+e*.25;
  o=vec4(r,1.);}`;
export const UP_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uGain;
void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=float((2-abs(x))*(2-abs(y)));s+=texture(uTex,vUv+vec2(x,y)*uPx).rgb*w;}o=vec4(s/16.*uGain,1.);}`;
export const RAYS_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex,uDepth;uniform vec2 uSun;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 d=(uSun-vUv)/40.;vec2 p=vUv+d*h(gl_FragCoord.xy);vec3 s=vec3(0.);float w=1.;
  for(int i=0;i<40;i++){float sk=step(.99995,texture(uDepth,p).r);s+=min(texture(uTex,p).rgb,vec3(5.))*sk*w;w*=.965;p+=d;}
  float f=smoothstep(1.15,.0,length((uSun-vUv)*vec2(1.6,1.)));o=vec4(s/40.*f,1.);}`;

export const FINAL_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;
uniform sampler2D uTex,uBloom,uSoft,uRays,uAoT,uFlare;uniform vec2 uRes;uniform float uSharp,uTime,uRayAmt,uBloomAmt,uExpo,uSat,uToon,uVig,uTilt,uTiltY,uFade,uContrast,uLine;uniform vec3 uLift,uGain,uFlareCol;uniform float uBars;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
// Crisper edges for a picture that is stretched to the screen. It never goes beyond its neighbours, so no edge gets a halo.
vec3 sharp(vec3 c){
  if(uSharp<=0.)return c;vec2 p=1./uRes;
  vec3 a=texture(uTex,vUv+vec2(p.x,0.)).rgb,b=texture(uTex,vUv-vec2(p.x,0.)).rgb,d=texture(uTex,vUv+vec2(0.,p.y)).rgb,e=texture(uTex,vUv-vec2(0.,p.y)).rgb;
  a/=1.+max(a.r,max(a.g,a.b));b/=1.+max(b.r,max(b.g,b.b));d/=1.+max(d.r,max(d.g,d.b));e/=1.+max(e.r,max(e.g,e.b));vec3 m=c/(1.+max(c.r,max(c.g,c.b)));
  vec3 s=clamp(m+(m*4.-a-b-d-e)*uSharp,min(m,min(min(a,b),min(d,e))),max(m,max(max(a,b),max(d,e))));return s/max(1.-max(s.r,max(s.g,s.b)),.004);
}
void main(){
  vec2 cc=vUv-.5;
  if(uToon>.5){
    vec3 r=sharp(texture(uTex,vUv).rgb);vec4 bk=texture(uSoft,vUv);r=mix(r,bk.rgb,bk.a)+texture(uBloom,vUv).rgb*uBloomAmt;
    r=mix(vec3(dot(r,vec3(.3,.59,.11))),r,uSat);
    o=vec4(pow(clamp(r,0.,1.),vec3(1./1.0))*uFade,1.);return;
  }
  vec2 ca=cc*dot(cc,cc)*.0035;
  vec3 c=vec3(texture(uTex,vUv+ca).r,texture(uTex,vUv).g,texture(uTex,vUv-ca).b);
  c=sharp(c);vec4 bk=texture(uSoft,vUv);c=mix(c,bk.rgb,bk.a);
  float lum=max(c.r,max(c.g,c.b));float ao=texture(uAoT,vUv).r;c*=mix(1.,ao,1.-smoothstep(.25,1.2,lum));
  c+=texture(uBloom,vUv).rgb*uBloomAmt+texture(uRays,vUv).rgb*uRayAmt+texture(uFlare,vUv).rgb*uFlareCol;
  c*=uExpo;c=aces(c*1.45);
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uSat);
  c=c*uGain+uLift*(1.-c);c=mix(c,c*c*(3.-2.*c),uContrast);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  float v=1.-uVig*pow(length(cc*vec2(1.05,1.15))*1.28,2.6);c*=v;
  c+=(h(gl_FragCoord.xy+fract(uTime)*97.)-.5)*.022;
  c*=smoothstep(uBars-.001,uBars,vUv.y)*smoothstep(uBars-.001,uBars,1.-vUv.y);
  o=vec4(c*uFade,1.);
}`;

// Depth alone, drawn a second time: far quicker than copying it out of the smoothed picture.
export const Z_FS = `#version 300 es
precision highp float;void main(){}`;

// The picture at half size for the lens blur. Where something sharp meets a blurred background the sharp side wins,
// so the monument's edge never leaks into the discs around it.
export const HALF_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;
void main(){vec4 a=texture(uTex,vUv+vec2(-.5,-.5)*uPx),b=texture(uTex,vUv+vec2(.5,-.5)*uPx),c=texture(uTex,vUv+vec2(-.5,.5)*uPx),d=texture(uTex,vUv+vec2(.5,.5)*uPx);
  vec4 k=abs(vec4(a.a,b.a,c.a,d.a));float m=min(min(k.x,k.y),min(k.z,k.w));vec4 w=1./(1.+24.*(k-m));
  float s=k.x==m?a.a:k.y==m?b.a:k.z==m?c.a:d.a;o=vec4((min(a.rgb,18.)*w.x+min(b.rgb,18.)*w.y+min(c.rgb,18.)*w.z+min(d.rgb,18.)*w.w)/dot(w,vec4(1.)),s);}`;

// Lens blur. Samples run out along a golden-angle spiral; each one only reaches as far as its own circle of
// confusion, so blurred lamps open into discs while the sharp monument never smears into its surroundings.
export const DOF_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uMax,uTaps;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec4 c0=texture(uTex,vUv);float cc=abs(c0.a)*uMax;vec3 s=c0.rgb;float w=1.,nearW=0.,tot=1.;float rot=h(gl_FragCoord.xy)*6.283;
  for(float i=1.;i<uTaps;i++){
    float r=sqrt(i/uTaps)*uMax,a=i*2.3999632+rot;vec2 d=vec2(cos(a),sin(a)*1.0)*r*vec2(.86,1.12);
    vec4 q=texture(uTex,vUv+d*uPx);float sc=abs(q.a)*uMax;
    float reach=q.a<0.?sc:min(sc,max(cc*1.6,.0)+.0);          // a far sample cannot spill over something sharper in front
    float k=smoothstep(r-1.5,r+.5,reach);vec3 col=q.rgb;
    float rim=mix(1.,1.+.9*smoothstep(.55,.95,r/max(sc,.5)),step(1.,max(col.r,col.g)));
    k*=rim;s+=col*k;w+=k;tot+=1.;nearW+=q.a<0.?smoothstep(r-1.5,r+.5,sc):0.;
  }
  float na=clamp(nearW/tot*2.4,0.,1.);
  o=vec4(s/w,max(smoothstep(.6,2.4,cc),na));
}`;
export const FILL_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;
void main(){vec4 s=texture(uTex,vUv)*2.;float w=2.;for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec4 q=texture(uTex,vUv+vec2(cos(a),sin(a))*uPx*1.35);s+=q;w+=1.;}o=s/w;}`;
// Contact shadows from the depth buffer: cornices, columns and arches get the soft dark edges real stone has.
export const AO_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uDepth;uniform vec2 uPx,uTan;uniform float uNear,uFar,uRad,uStr;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float z(vec2 u){float d=texture(uDepth,u).r*2.-1.;return 2.*uNear*uFar/(uFar+uNear-d*(uFar-uNear));}
vec3 P(vec2 u){float d=z(u);return vec3((u*2.-1.)*uTan*d,-d);}
void main(){
  vec3 p=P(vUv);if(-p.z>1400.){o=vec4(1.);return;}
  vec3 r1=P(vUv+vec2(uPx.x,0.))-p,l1=p-P(vUv-vec2(uPx.x,0.)),u1=P(vUv+vec2(0.,uPx.y))-p,d1=p-P(vUv-vec2(0.,uPx.y));
  vec3 n=normalize(cross(abs(r1.z)<abs(l1.z)?r1:l1,abs(u1.z)<abs(d1.z)?u1:d1));
  float a=0.,rot=h(gl_FragCoord.xy)*6.283;const int N=14;
  for(int j=0;j<2;j++){float R=j==0?uRad:uRad*3.6;float sr=min(R/(uTan.y*-p.z)*.5,.12);
    for(int i=0;i<N;i++){float k=(float(i)+.5)/float(N),an=float(i)*2.39996+rot;vec2 d=vec2(cos(an)*uTan.y/uTan.x,sin(an))*sr*sqrt(k);
      vec3 v=P(vUv+d)-p;float L=length(v)+1e-4;a+=max(dot(n,v/L)-.12,0.)*smoothstep(R*2.2,R*.4,L);}}
  o=vec4(clamp(1.-a/float(N)*uStr,.0,1.));
}`;
export const STREAK_FS = `#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform float uStep;
void main(){vec3 s=vec3(0.);float w=0.;for(int i=-14;i<=14;i++){float g=exp(-abs(float(i))*.20);vec3 c=texture(uTex,vUv+vec2(float(i)*uStep,0.)).rgb;s+=max(c-.35,0.)*g;w+=g;}o=vec4(s/w,1.);}`;

export const INK_FS = COMMON + `
in vec2 vUv;out vec4 o;uniform sampler2D uTex,uDepth;uniform mat4 uInvVP;uniform vec2 uRes;uniform float uLine,uSkyCoc;
float lin(float d){return 2.*1.5*6000./(6000.+1.5-(d*2.-1.)*(6000.-1.5));}
void main(){
  vec2 px=1./uRes;vec4 c=texture(uTex,vUv);float e=0.,seam=0.,rim=1.;float zs=texture(uDepth,vUv).r,zn=zs;
  float z0=lin(zs);
  // The line is drawn on whatever lies behind, so thin rails and spokes keep their own colour inside it.
  // 1/depth runs straight across any flat surface, so opposite pairs cancel there and only real edges are left.
  for(int i=0;i<6;i++){float a=float(i)*.5236;vec2 d=vec2(cos(a),sin(a))*px*uLine;float al=max(texture(uTex,vUv+d*.75).a,texture(uTex,vUv-d*.75).a),da=texture(uDepth,vUv+d).r,db=texture(uDepth,vUv-d).r,dz=z0/lin(da)+z0/lin(db)-2.;
    if(dz>.012){zn=min(zn,min(da,db));e=1.;}else if(dz<-.012)rim=0.;else seam=max(seam,smoothstep(.02,.05,al-c.a)*.9);}
  // Seams between two colours stop short of an outline, or every outline would get a second, broken line inside it.
  e=max(e,seam*rim);
  vec4 w=uInvVP*vec4(vec3(vUv,zs)*2.-1.,1.);vec3 p=w.xyz/w.w;float L=length(p-uCam);
  // A line is as sharp as the thing it goes around, also in front of a blurred background.
  vec4 wn=uInvVP*vec4(vec3(vUv,zn)*2.-1.,1.);vec3 pn=wn.xyz/wn.w;L=length(pn-uCam);
  o=vec4(mix(c.rgb,vec3(.141,.086,.388),e*(1.-smoothstep(260.,620.,L)*.8)),zn>.99995?uSkyCoc:coc(pn));
}`;
