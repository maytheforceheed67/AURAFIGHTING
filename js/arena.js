'use strict';
/* Floating shrine under a broken moon, plus the two realms that can overwrite it. */
const Arena = { R: 12.5 };

Arena.init = scene => {
  const sh = { uT: U.uT, uRA: U.uRA, uRB: U.uRB, uRC: U.uRC, uRR: U.uRR, uTense: U.uTense, uBt: U.uBt, uStorm: U.uStorm, uBlood: U.uBlood, uBolt: U.uBolt, uBoltD: U.uBoltD };
  /* sky */
  Arena.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: Object.assign({}, sh),
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
    fragmentShader: `varying vec3 d;uniform float uT,uRA,uRB,uTense,uBt,uStorm,uBlood,uBolt;uniform vec3 uBoltD;` + G_NOISE + `
    float cw(vec2 q,vec2 o){float g=fbm(q*1.7)*1.4;return fbm(q*vec2(1.,1.6)+g+o);}
    vec3 night(vec3 v){float h=v.y;
     vec3 c=mix(vec3(.86,.40,.20),vec3(.30,.27,.27),smoothstep(-.03,.07,h));c=mix(c,vec3(.075,.19,.24),smoothstep(.05,.22,h));
     c=mix(c,vec3(.028,.075,.115),smoothstep(.2,.5,h));c=mix(c,vec3(.012,.03,.055),smoothstep(.45,.95,h));
     vec2 s=vec2(atan(v.x,v.z)*26.,v.y*40.);vec2 i=floor(s);float r=h21(i);vec2 f=fract(s)-.5-(h22(i)-.5)*.6;
     c+=vec3(.9,.95,1.)*step(.93,r)*smoothstep(.09,.02,length(f))*smoothstep(.15,.4,h)*(.6+.4*sin(uT*2.+r*90.));
     vec3 md=normalize(vec3(-.30,.30,-1.));float a=acos(clamp(dot(v,md),-1.,1.));
     vec3 mx=normalize(cross(vec3(0,1,0),md)),my=cross(md,mx);vec2 mp=vec2(dot(v,mx),dot(v,my));float mz=1.+.30*uBlood;a/=mz;mp/=mz;float gp=1.+1.5*uBlood;
     // the moon, cracked in three; the pieces have drifted apart and rubble hangs in the gap
     float R=.235;c+=vec3(1.,.74,.44)*exp(-a*3.8)*.46+vec3(.62,.84,.9)*exp(-max(a-R,0.)*11.)*.26;
     if(a<R+.10&&dot(v,md)>0.){vec2 n1=normalize(vec2(.86,.50)),n2=normalize(vec2(-.35,.94));float jg=(fbm(mp*17.)-.5)*.055+(abs(fract(dot(mp,vec2(-.50,.86))*7.)-.5)-.25)*.030;
       vec2 o1=(n1*.026+vec2(.004,-.006))*gp,o2=(n1*.040+n2*.020)*gp;float px=.0014;
       vec2 q=mp;float in_=0.,ed=9.;float s0=dot(mp,n1)-.045+jg;
       if(s0<0.){in_=1.;q=mp;ed=-s0;}
       else{vec2 q2=mp-o2;float t2=dot(q2,n2)-.02+jg*.8;vec2 q1=mp-o1;float t1=dot(q1,n2)-.02+jg*.8;if(t2>0.&&dot(q2,n1)-.045+jg>0.){in_=1.;q=q2;ed=min(t2,dot(q2,n1)-.045+jg);}else if(t1<0.&&dot(q1,n1)-.045+jg>0.){in_=1.;q=q1;ed=min(-t1,dot(q1,n1)-.045+jg);}}
       float lq=length(q);in_*=smoothstep(R+px,R-px,lq);
       if(in_>0.){float cr=fbm(q*13.+3.);vec2 vo=voro(q*13.);float rim=vo.x;vec3 m=mix(vec3(1.14,1.04,.84),vec3(.94,.79,.60),smoothstep(.49,.51,cr));m=mix(m,vec3(.92,.74,.56),smoothstep(.30,.28,rim)*.75);m+=vec3(.20,.17,.12)*smoothstep(.30,.31,rim)*smoothstep(.36,.34,rim);
         m*=mix(1.,.70,smoothstep(.03,.17,dot(q,vec2(.72,-.7))));m=mix(m,vec3(.42,.27,.22),smoothstep(.0085,.0065,ed)*step(.0,s0+.5));m=mix(m,vec3(1.6,1.35,1.),smoothstep(.0125,.011,ed)*smoothstep(.0085,.0095,ed)*.6);m=mix(m,vec3(m.r*1.32,m.g*.30+.02,m.b*.24+.02)+vec3(.9,.16,.05)*smoothstep(.03,.0,ed)*step(.0,s0+.5),uBlood);m*=1.-.30*uStorm;c=mix(c,m,in_);}
       for(int i=0;i<7;i++){float fi=float(i);vec2 h=h22(vec2(fi,4.));vec2 sp=vec2(-.50,.86)*(h.x-.5)*.52+n1*(.070+.05*h.y)+vec2(0.,sin(uT*.3+fi)*.003);vec2 z=mp-sp;float an=fi*2.1+uT*.05;z=mat2(cos(an),sin(an),-sin(an),cos(an))*z;float sz=.007+.012*h21(vec2(fi,9.));float f=max(abs(z.x)*.9+abs(z.y)*.6,abs(z.y)*1.3-z.x*.5)-sz;if(in_<.5)c=mix(c,z.y>0.?vec3(1.15,1.,.78):vec3(.62,.45,.36),smoothstep(px,-px,f));}}
     // ink-wash cloud bands, cut hard like a print, lit on the moon side
     float ca=atan(v.x,-v.z);vec2 q=vec2(ca*2.4+uT*.006,h*8.);vec2 lo=vec2(-.13,.20);float w=0.,wl=0.;if(h>0.&&h<.62){w=cw(q,vec2(0.));wl=cw(q,lo);
      if(abs(ca)>2.6){vec2 q2=q-vec2(sign(ca)*15.0796,0.);float t=(abs(ca)-2.6)/.5416*.5;w=mix(w,cw(q2,vec2(0.)),t);wl=mix(wl,cw(q2,lo),t);}}
     float bd=smoothstep(.0,.10,h)*smoothstep(.62,.16,h);float k=w*bd*1.45,kl=wl*bd*1.45;
     float nr=exp(-a*2.4);vec3 lit=mix(vec3(.07,.16,.20),vec3(.95,.60,.36),nr);
     k+=(uStorm*.17+uBlood*.03)*bd;kl+=(uStorm*.17+uBlood*.03)*bd;float c1=smoothstep(.55,.562,k),c2=smoothstep(.655,.667,k),c3=smoothstep(.78,.79,k);
     c=mix(c,lit*.50+c*.22,c1*.86);c=mix(c,lit*.92+.02,c2*.80);c=mix(c,lit*.30+vec3(.012,.03,.045),c3*.80);
     float rl=smoothstep(.03,.055,k-kl)*c1;c=mix(c,lit*1.45+vec3(.05),rl*(.35+.6*nr));
     // two ridges of far mountains standing in the haze
     vec2 hd=normalize(v.xz+1e-5);float r1=(1.-abs(2.*vn(hd*4.+7.)-1.))*.070+(1.-abs(2.*vn(hd*11.+3.)-1.))*.028+vn(hd*37.)*.008,r2=(1.-abs(2.*vn(hd*6.+31.)-1.))*.046+(1.-abs(2.*vn(hd*17.+13.)-1.))*.020+vn(hd*60.)*.005;
     vec3 hz=mix(vec3(.62,.32,.19),vec3(.34,.24,.21),smoothstep(.0,.9,length(hd-normalize(vec2(-.30,-1.)))));
     c=mix(c,mix(hz*.95,vec3(.16,.19,.22),smoothstep(-.005,.085,h)),smoothstep(r1+.0012,r1-.0012,h));c=mix(c,mix(hz*.72,vec3(.055,.095,.12),smoothstep(-.01,.055,h)),smoothstep(r2+.0012,r2-.0012,h));
     // round two: everything goes to slate and the cloud tops carry the lightning; round three: the whole sky bleeds
     c=mix(c,vec3(c.r*.34+c.b*.12,c.g*.52+c.r*.15,c.b*.80+c.r*.24)*.88,uStorm);if(uBolt>.003){float g=exp(-acos(clamp(dot(v,uBoltD),-1.,1.))*2.0);c+=vec3(.46,.60,1.05)*uBolt*(g*(.35+1.1*c1)+.05)*step(r1,h);}
     c=mix(c,vec3(c.r*.46+c.g*.16+.012,c.g*.15+c.r*.030+.004,c.b*.46+c.r*.20+.030),uBlood*(1.-.8*step(a,.37)*step(.9,c.r)));
     return c;}
    vec3 cinder(vec3 v){float h=v.y;vec3 c=mix(vec3(1.05,.20,.05),vec3(.50,.03,.03),smoothstep(-.02,.22,h));c=mix(c,vec3(.13,.0,.015),smoothstep(.15,.7,h));
     vec2 q=vec2(atan(v.x,-v.z)*3.,h*6.-uT*.12);float w=fbm(q+fbm(q*1.6+uT*.1)*1.8);c=mix(c,vec3(.045,.0,.008),smoothstep(.52,.54,w)*smoothstep(.0,.2,h));c=mix(c,vec3(1.1,.28,.05),(smoothstep(.49,.51,w)-smoothstep(.52,.54,w))*.7);
     vec3 md=normalize(vec3(-.12,.36,-1.));float a=acos(clamp(dot(v,md),-1.,1.));float an=atan(v.y-md.y,v.x-md.x);
     float co=.27+.035*uBt+.05*vn(vec2(an*5.,uT*1.4))+.025*vn(vec2(an*13.,-uT*2.));c+=vec3(1.3,.35,.08)*exp(-max(a-.25,0.)*7.)*.9;c=mix(c,vec3(1.8,.75,.25),smoothstep(co,co-.012,a));c=mix(c,vec3(.02,.0,.005),smoothstep(.245,.24,a));return c;}
    vec3 zenith(vec3 v){vec3 ax=normalize(vec3(0.,.62,-.8));vec3 mx=normalize(cross(vec3(0,1,0),ax)),my=cross(ax,mx);float a=acos(clamp(dot(v,ax),-1.,1.));float an=atan(dot(v,my),dot(v,mx));
     vec3 c=mix(vec3(.03,.02,.10),vec3(.20,.14,.55),smoothstep(1.7,.35,a));
     float sw=an*2.+3.2/(a+.12)-uT*.7;float f=fbm(vec2(sw,a*7.));c+=vec3(.35,.28,1.)*smoothstep(.55,.75,f)*.55*smoothstep(1.8,.4,a);
     float st=vn(vec2(an*70.,(a+uT*.12)*9.));c+=vec3(.9,.92,1.2)*smoothstep(.93,.99,st);
     float R=.30;float dk=fbm(vec2(an*3.-uT*1.6,a*26.));float ring=smoothstep(R,R+.02,a)*smoothstep(R+.26,R+.02,a);c+=mix(vec3(.45,.32,1.4),vec3(1.7,1.6,1.8),smoothstep(.12,.0,a-R))*ring*(.45+dk*1.2);
     c+=vec3(1.6,1.5,2.)*smoothstep(.012+.03*uBt,.0,abs(a-R-.006));c*=smoothstep(R-.012,R,a);return c;}
    void main(){vec3 v=normalize(d);vec3 c=night(v);float ed=fbm(vec2(atan(v.x,v.z)*4.,v.y*6.))*.35;
     if(uRA>0.001){float m=smoothstep(0.,.03,uRA*1.5-.12-max(v.y,0.)*.9-ed*.4);c=mix(c,cinder(v),m);}
     if(uRB>0.001){float m=smoothstep(0.,.03,uRB*1.5-.12-max(v.y,0.)*.9-ed*.4);c=mix(c,zenith(v),m);}
     gl_FragColor=vec4(c*(1.-uTense*.55),1.);}`
  }));
  Arena.sky.frustumCulled = false; Arena.sky.renderOrder = 6; scene.add(Arena.sky);

  /* ground */
  const gm = Arena.gm = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uFP: U.uFP, uFC: U.uFC, uL: U.uL, uWall: { value: new THREE.Vector4(0, 0, 0, 0) }, uPl: { value: new THREE.Vector4(0, 99, 0, 99) }, uPh: { value: new THREE.Vector2() }, uPa: { value: [v3(), v3()] }, uPb: { value: [v3(), v3()] } }, sh),
    vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 p;uniform float uT,uRA,uRB,uRR,uTense,uBt,uStorm,uBlood,uBolt;uniform vec3 uRC,uPa[2],uPb[2];uniform vec4 uPl;uniform vec2 uPh;` + G_AA + G_NOISE + G_LIGHT + `
    void main(){float r=length(p.xz),an=atan(p.x,p.z);vec3 V=normalize(cameraPosition-p);
     // concentric flagstones
     float ri=floor(r/1.55),rf=fract(r/1.55);float cnt=2.*floor(ri*2.5+3.);float at=((an+(vn(p.xz*2.1+5.)-.5)*.05/max(r*.4,.6))/6.28318+.5)*cnt+.5-.25*cnt+(h21(vec2(ri,4.))-.5)*.16;vec2 id=vec2(ri,mod(floor(at),cnt));float h=h21(id+3.);
     float fw=fwidth(r)*1.2;float e0=rf*1.55,e1=(1.-rf)*1.55,wd=6.28318*r/cnt,g0=fract(at)*wd,g1=(1.-fract(at))*wd;float jr=min(e0,e1),ja=min(g0,g1);
     float n=fbm(p.xz*1.7),n2=fbm(p.xz*7.);float jm=min(jr,ja)-max(0.,n2-.52)*.16;float dC=length(cameraPosition-p),fl=mix(1.,.38,smoothstep(5.,15.,dC));float j=(1.-smoothstep(.008,.017+fw*.9,jm))*fl;
     // each slab sits a little crooked, so each takes the light differently; worn lips catch the moon
     vec2 er=p.xz/max(r,.01),et=vec2(er.y,-er.x);float tl=dot(h22(id+5.)-.5,vec2(1.,.7));
     vec3 c=mix(vec3(.112,.160,.184),vec3(.185,.228,.236),h);c=mix(c,vec3(.215,.196,.186),step(.80,h21(id+31.))*.55);c*=1.+tl*.34;c*=.93+.12*st(.47,n);c+=.022*st(.60,n2);
     float lp=.052+fw*.5;vec2 Lh=normalize(uL.xz);float li=dot(er,Lh)*(step(e1,lp)-step(e0,lp))+dot(et,Lh)*(step(g1,lp)-step(g0,lp));float near=1.-smoothstep(.02,.05,fw);
     c*=1.+clamp(li,-1.,1.)*.75*(1.-j)*mix(.4,1.,near)*step(.30,vn(p.xz*3.1));
     vec2 vo=voro(p.xz*.42+h*2.);float ck=(1.-st(.012,vo.y-vo.x))*fl*step(.55,h21(floor(p.xz*.42)+9.));
     vec2 hq=mat2(.82,.57,-.57,.82)*p.xz;float ha=st(.74,vn(vec2(hq.x*2.2+floor(hq.y*15.)*3.7,floor(hq.y*15.))))*(1.-smoothstep(.20,.42,abs(fract(hq.y*15.)-.5)))*step(n,.50)*near;c*=1.-ha*.26;
     c=mix(c,vec3(.020,.032,.040),max(j,ck*.85));
     float ms=smoothstep(7.,13.,r)*st(.52,vn(p.xz*1.3+3.)*.6+n2*.4)*smoothstep(.17,.05,jm);c=mix(c,vec3(.115,.165,.105)*(.7+n2*.8),ms*.75*(1.-j*.4));
     c*=mix(vec3(1.),vec3(.62,.76,.88),uStorm);c*=mix(vec3(1.),vec3(.86,.70,.84),uBlood);
     // a pool of moonlight follows each fighter; the rim of the stage falls away
     {float k0=length((p.xz-uPl.xy)*vec2(1.,1.12)),k1=length((p.xz-uPl.zw)*vec2(1.,1.12));float q=min(k0,k1)+(n-.5)*.22;c*=.86+.14*(1.-smoothstep(1.2,2.6,q))+(.20*(1.-st(.95,q))+.17*(1.-st(1.55,q)))*(1.-.35*uBlood);c*=1.-.22*smoothstep(4.5,11.,r);}
     // engraved seal
     float rg=smoothstep(.06,.045,abs(r-5.6))+smoothstep(.03,.02,abs(r-5.25))+smoothstep(.06,.045,abs(r-11.9));
     float tk=step(5.6,r)*step(r,6.0)*step(abs(fract(an*24./6.28318)-.5),.06);
     float sq=0.;for(int i=0;i<3;i++){float a=float(i)*2.0944+.80;vec2 d=vec2(cos(a),sin(a));sq=max(sq,smoothstep(.05,.035,abs(dot(p.xz,d)-2.62))*step(r,5.25));sq=max(sq,smoothstep(.05,.035,abs(dot(p.xz,d)+2.62))*step(r,5.25));}
     float seal=clamp(rg+tk+sq,0.,1.);c=mix(c,vec3(.03,.045,.05),seal*.7);c+=mix(vec3(.95,.42,.16),mix(vec3(.30,.62,1.),vec3(1.6,.14,.05),uBlood),max(uStorm,uBlood))*seal*(.10+.06*sin(uT*1.3+r)+uBlood*(.30+.45*uBt));
     if(uBlood>.01){float lv=(1.-smoothstep(.0,.16,vo.y-vo.x))*step(.40,h21(floor(p.xz*.42)+9.));float co=1.-smoothstep(.0,.045,vo.y-vo.x);c+=mix(vec3(1.3,.13,.03),vec3(2.1,.95,.28),co)*lv*(.18+co*.9)*uBlood*(.55+.30*sin(uT*1.7+n*9.)+.4*uBt);}
     // rain left in the hollows: the sky lies in it upside down
     vec3 md=normalize(vec3(-.30,.30,-1.));float pw=vn(p.xz*.52+4.)*.66+vn(p.xz*1.3+9.)*.34+(n-.5)*.10-.10*smoothstep(5.,1.5,r)*(1.-uStorm);float pt=.700-.150*uStorm;float pu=st(pt,pw)*(1.-seal*.5);float pl=st(pt-.015,pw)*(1.-st(pt,pw));
     vec3 nn=normalize(vec3((h22(id+5.)-.5)*.13+(n2-.5)*.03,1.).xzy);vec3 q0=reflect(-V,nn);float s=dot(q0,md);c+=mix(vec3(.95,.72,.48),vec3(.80,.26,.20),uBlood)*(st(.950,s)*.09+st(.972,s)*.10+st(.988,s)*.12)*(1.-j)*(1.-pu)*(.75+.35*n2);
     if(pu+pl>.0){vec2 rp=vec2(0.);float rh=0.;if(uStorm>.01)for(int i=0;i<2;i++){vec2 z=p.xz*(1.5+float(i)*.9)+float(i)*5.3;vec2 ic=floor(z);float tt=uT*1.25+h21(ic+float(i))*7.;vec2 o=z-ic-.5-(h22(ic+floor(tt))-.5)*.5;float l=length(o),rt=fract(tt),w=(1.-smoothstep(.0,.055,abs(l-rt*.42)))*(1.-rt);rp+=o/max(l,.01)*w;rh+=w;}
       vec3 pn=normalize(vec3((vn(p.xz*3.+uT*.5)-.5)*.045+rp.x*.22*uStorm,1.,(vn(p.xz*3.4-uT*.4)-.5)*.045+rp.y*.22*uStorm));vec3 pq=reflect(-V,pn);vec3 k=mix(vec3(.80,.38,.20),vec3(.10,.20,.25),smoothstep(-.02,.22,pq.y));k=mix(k,vec3(.03,.075,.11),smoothstep(.2,.55,pq.y));float ms2=dot(pq,md);k=mix(k,vec3(.62,.50,.37),st(.9725,ms2));k+=vec3(.9,.6,.36)*smoothstep(.86,.97,ms2)*.16;k=mix(k,vec3(k.r*.34+k.b*.1,k.g*.55+k.r*.15,k.b*.85+k.r*.25)*.95+vec3(.20,.28,.36)*rh*uStorm+vec3(.35,.45,.75)*uBolt,uStorm);k=mix(k,vec3(k.r*.52+k.g*.16,k.g*.14+k.r*.03,k.b*.45+k.r*.17),uBlood);float fr=pow(1.-max(dot(pn,V),0.),2.)*.50+.28;for(int i=0;i<2;i++){vec2 dq=(i==0?uPl.xy:uPl.zw)-p.xz;float s2=max(dot(pq.xz,pq.xz),1e-4),sa=dot(dq,pq.xz)/s2;float hh=sa*pq.y-(i==0?uPh.x:uPh.y),wq=abs(pq.x*dq.y-pq.z*dq.x)/sqrt(s2),rq=hh<0.?0.:hh<.80?.105:hh<1.46?.25:hh<1.54?.10:.17*sqrt(max(0.,1.-pow((hh-1.68)/.18,2.)));if(hh<.80)wq=abs(wq-.15*(1.-hh*.9));wq+=(vn(p.xz*vec2(2.2,9.)+uT*.8)-.5)*.13;if(sa>0.&&rq>0.){float si=1.-st(rq,wq);vec3 bc=mix(uPa[i],uPb[i],step(.92,hh));bc=mix(bc,bc*1.9+.05,st(rq*.62,wq));si*=1.-smoothstep(1.3,3.0,length(p.xz-(i==0?uPl.xy:uPl.zw)));k=mix(k,bc,si*.78);fr=mix(fr,max(fr,.52),si);}}c=mix(c,mix(c*.45,k,fr),pu);c*=1.-pl*.45;}
     // lanterns throw pools of warm light
     for(int i=0;i<3;i++){vec2 lq=i==0?vec2(6.4,-17.):i==1?vec2(17.,5.4):vec2(17.4,-5.6);float l=length(vec2(abs(p.x),p.z)-lq);float k=1./(1.+l*l*.16);k=floor(k*9.)/9.*.6+k*.4;c+=vec3(1.,.46,.15)*k*(c*2.6+.05)*(.85+.25*uBt);}
     // fallen maple leaves, thickest at the edge
     for(int k=0;k<2;k++){vec2 z=p.xz*(1.35+float(k)*.5)+float(k)*13.7;vec2 i=floor(z),f=fract(z)-.5;vec2 hh=h22(i+2.);if(hh.x<mix(.03,.34,smoothstep(3.,12.5,r))){f-=(h22(i+7.)-.5)*.5;float an2=atan(f.y,f.x)+hh.y*19.,rr=length(f);float tr=1.-abs(fract(an2*.79577)-.5)*2.;float lf=.17*(.50+.50*tr)*(.74+.26*cos(an2));lf=max(lf,.012+.15*step(abs(abs(an2-3.1416*floor(an2/3.1416+.5))),.07)*step(cos(an2),0.));float le=1.-st(lf,rr);float sd=(1.-st(lf+.012,length(f-vec2(.018,.022))))*(1.-le);c*=1.-sd*.55;c=mix(c,mix(vec3(.62,.085,.045),vec3(.86,.34,.07),step(.62,h21(i+17.)))*(.72+.5*h21(i+3.))*(1.-.35*(1.-st(.010,abs(fract(an2*.79577)-.5)*rr))),le);}}
     c+=c*vec3(.7,.95,1.4)*uBolt*1.1;
     // low mist creeping in from the edge
     {float mw=r<8.?0.:fbm2(p.xz*.23+vec2(uT*.05,uT*.02));float ms3=smoothstep(8.,19.,r)*st(.47,mw)*.34+smoothstep(12.,21.,r)*st(.58,mw)*.30;vec3 mc=mix(mix(vec3(.34,.25,.22),vec3(.16,.24,.31),uStorm),vec3(.34,.06,.07),uBlood);c=mix(c,mc,ms3);}
     c+=fxl(p,vec3(0,1,0))*(c*2.2+.06);
     float rm=0.;
     float da=length(p.xz-uRC.xz)+fbm(p.xz*.8)*1.5;float in_=smoothstep(uRR,uRR-.4,da),ed=smoothstep(.9,0.,abs(da-uRR))*step(.1,uRR)*step(uRR,38.);
     if(uRA>.001){vec3 k=vec3(.035,.004,.008);float w=sin(r*2.6-uT*1.8+fbm(p.xz*.7+uT*.1)*7.);k+=vec3(.55,.05,.02)*smoothstep(.86,.95,w)*.55;vec3 q=reflect(-V,normalize(vec3((n-.5)*.18,1.,(n2-.5)*.18)));
       k+=mix(vec3(.75,.10,.03),vec3(.16,.0,.012),smoothstep(.0,.45,q.y));vec3 sd=normalize(vec3(-.12,.36,-1.));k+=vec3(1.6,.6,.2)*smoothstep(.93,.95,dot(q,sd))*.6;k+=fxl(p,vec3(0,1,0))*.35;c=mix(c,k,in_*uRA);}
     if(uRB>.001){vec3 k=vec3(.02,.016,.07);vec2 g=abs(fract(p.xz*.5)-.5);float ln=smoothstep(.485,.5,max(g.x,g.y));k+=vec3(.30,.26,.95)*ln*.55*exp(-r*.05);k+=vec3(.25,.2,.8)*exp(-r*.16)*.35;
       vec3 q=reflect(-V,vec3(0,1,0));vec3 sd=normalize(vec3(0.,.62,-.8));float a=acos(clamp(dot(q,sd),-1.,1.));k+=vec3(.8,.7,1.6)*smoothstep(.05,.0,abs(a-.33))*.5;k+=vec3(.9)*step(.985,h21(floor(p.xz*3.)))*step(length(fract(p.xz*3.)-.5),.12);k+=fxl(p,vec3(0,1,0))*.35;c=mix(c,k,in_*uRB);}
     c+=mix(vec3(2.,.6,.15),vec3(.9,.8,2.4),step(uRA,uRB))*ed*max(uRA,uRB);
     float rl=max(uRA,uRB)*in_;if(r>21.8+fbm(vec2(an*9.,2.))*1.2&&rl<.5)discard;
     c*=mix(smoothstep(24.,17.,r)*.45+.55,1.,rl);
     float fg=smoothstep(26.,90.,length(cameraPosition-p));c=mix(c,mix(vec3(.9,.15,.05),vec3(.1,.07,.3),step(uRA,uRB)),fg*rl);
     gl_FragColor=vec4(c*(1.-uTense*.5),1.);}`
  });
  const gr = new THREE.Mesh(new THREE.CircleGeometry(100, 64).rotateX(-PI / 2), gm); gr.renderOrder = 5; scene.add(gr);

  /* static scenery, one merged mesh */
  const b = new Builder(), st = '#3a474c', sd = '#28343a', lt = '#55656a', red = '#8c2a1e', rd2 = '#5c1a14', X = [1, 0, 0], Z = [0, 0, 1];
  let sr = 7; const rr = (a, c) => { sr = (sr * 16807) % 2147483647; return a + sr / 2147483647 * (c - a); };
  // rim of the island and its rock root
  b.loft([[-.05, 22.2], [-1.0, 22.6], [-2.4, 21.0], [-6, 16], [-12, 9], [-20, 2.5]].map(([y, r]) => ({ p: [0, y, 0], a: r, b: r, ox: t => 1 + .05 * Math.sin(t * 7 + y) + .04 * Math.sin(t * 17 + y * 2) })), 40, { col: s => s === 0 ? st : s & 1 ? sd : '#1f2a2f', mat: [0, 0, 1.5], flat: true, cap1: true });
  const pillar = (x, z, h, r, br) => {
    b.box([x, .22, z], [r * 1.7, .22, r * 1.7], { col: st }); b.box([x, .54, z], [r * 1.4, .12, r * 1.4], { col: lt });
    const R_ = []; for (let i = 0; i <= 6; i++) R_.push({ p: [x + rr(-.02, .02), .6 + h * i / 6, z], a: r * (1 - i * .018), b: r * (1 - i * .018), pl: [8, .03] });
    if (br) { const l = R_[6]; l.ox = t => .75 + .25 * Math.sin(t * 2 + x); l.p[1] += .4; }
    b.loft(R_, 16, { col: s => s % 3 === 2 ? sd : st, cap1: true, mat: [0, 0, 1.4] });
    if (!br) { b.box([x, .72 + h, z], [r * 1.45, .14, r * 1.45], { col: lt }); b.box([x, 1.0 + h, z], [r * 1.8, .16, r * 1.8], { col: st }); }
  };
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .22, r = 19.4, x = Math.sin(a) * r, z = -Math.cos(a) * r; if (Math.abs(Math.sin(a)) < .3 && Math.cos(a) > 0) continue; pillar(x, z, [6.4, 2.2, 5.2, 1.3, 7.2, 3.4, 1.8][i % 7], .62, i % 7 !== 0 && i % 7 !== 4); }
  // great torii framing the moon
  const top = new Builder(), brk = new Builder(), flo = new Builder(), torii = (x, z, s, yaw = 0, T = b) => {
    const cx = Math.cos(yaw), sx = Math.sin(yaw), ax = [[cx, 0, -sx], [0, 1, 0], [sx, 0, cx]], P = (a, y) => [x + a * s * cx, y * s, z - a * s * sx];
    for (const q of [-1, 1]) { b.loft([[0, .52], [.5, .52], [.52, .40], [6.4, .34]].map(([y, r]) => ({ p: P(q * (3.3 - y * .05), y), a: r * s, b: r * s })), 12, { col: k => k < 2 ? '#1b1c22' : red, mat: [0, .2, 1.4] }); }
    T.box(P(0, 5.0), [3.5 * s, .24 * s, .20 * s], { ax, col: rd2, mat: [0, .2, 1.4] }); T.box(P(0, 5.65), [.22 * s, .5 * s, .16 * s], { ax, col: '#1b1c22', mat: [0, 0, 1.4] });
    for (let i = -4; i < 4; i++) { const m = (i + .5) / 4, up = m * m * .42, tl = Math.atan(m * .21) * 1; const cc = Math.cos(tl), ss = Math.sin(tl), e = [[cx * cc, ss, -sx * cc], [-cx * ss, cc, sx * ss], [sx, 0, cx]]; T.box(P(m * 4.7, 6.45 + up), [.62 * s, .24 * s, .30 * s], { ax: e, col: red, mat: [0, .2, 1.4] }); T.box(P(m * 4.8, 6.82 + up), [.66 * s, .14 * s, .44 * s], { ax: e, col: '#17181e', mat: [0, .2, 1.4] }); }
  };
  torii(0, -18.6, 1.15, 0, top);
  // rope and paper streamers
{ const rp = t => [t * 3.62, 5.12 - (1 - t * t) * 1.05, -18.2], R_ = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * 2 - 1, k = .085 + .085 * (1 - t * t), dy = 2 * t * 1.05 / 3.62, l = Math.hypot(1, dy); R_.push({ p: rp(t), a: k, b: k, u: [-dy / l, 1 / l, 0], v: [0, 0, 1], ox: a => 1 + .16 * Math.abs(Math.sin(a * 1.5 + i * .42)) }); }
    top.loft(R_, 18, { col: (s, k) => ((k + s * 1.2) % 6 + 6) % 6 < 1.1 ? '#6d5a35' : ((k + s * 1.2) % 6 + 6) % 6 < 3.6 ? '#d3bf8c' : '#b09a66', mat: [0, 0, 1.2], cap0: true, cap1: true });
    for (const t of [-.62, -.21, .21, .62]) { const [x, y] = rp(t); top.box([x, y - .10, -18.12], [.05, .10, .03], { col: '#d3bf8c' }); for (let k = 0; k < 4; k++) top.box([x + (k & 1 ? .075 : -.045), y - .30 - k * .19, -18.08], [.115, .105, .012], { col: '#efe9dc', ax: [[.985, k & 1 ? -.17 : .17, 0], [k & 1 ? .17 : -.17, .985, 0], [0, 0, 1]] }); } }
  { // by the last round the gate has come down: half a lintel, the rest adrift
    const rt = (z, x = 0, y = 0) => { const c = Math.cos(z), s_ = Math.sin(z), cy = Math.cos(y), sy = Math.sin(y); return [[c * cy, s_, -c * sy], [-s_ * cy, c, s_ * sy], [sy, 0, cy]]; }, S = 1.15, Zg = -18.6, wd = { col: red, mat: [0, .2, 1.4] }, tl = { col: '#17181e', mat: [0, .2, 1.4] }, L = { col: rd2, mat: [0, .2, 1.4] };
    brk.box([-2.55, 5.72, Zg], [1.70, .27, .23], Object.assign({ ax: rt(-.05) }, L)); brk.box([-.92, 5.56, Zg], [.34, .16, .15], Object.assign({ ax: rt(-.55, 0, .3) }, L)); brk.box([2.1, 2.05, Zg + 1.2], [2.25, .25, .23], Object.assign({ ax: rt(.86, 0, .25) }, L));
    for (let i = -4; i < 0; i++) { const m = (i + .5) / 4, up = m * m * .42 - (i === -1 ? .16 : 0), e = rt(Math.atan(m * .21) - (i === -1 ? .20 : 0)); brk.box([m * 5.4, 7.42 + up, Zg], [.71, .27, .34], Object.assign({ ax: e }, wd)); brk.box([m * 5.5, 7.84 + up, Zg], [.76, .16, .5], Object.assign({ ax: e }, tl)); }
    for (const [x, y, z, a, q, k] of [[.55, 8.5, 0, .5, .5, 1], [1.9, 9.5, .8, -.6, .9, .9], [3.5, 8.9, -.5, .9, -.4, 1], [4.9, 10.2, .5, -.3, .7, .8]]) { const e = rt(a, 0, q); flo.box([x, y, Zg + z], [.71 * k, .27 * k, .34 * k], Object.assign({ ax: e }, wd)); flo.box([x - e[0][1] * 0 + e[1][0] * .40 * k, y + e[1][1] * .40 * k, Zg + z + e[1][2] * .40 * k], [.76 * k, .16 * k, .5 * k], Object.assign({ ax: e }, tl)); }
    const RP = [[-3.55, 5.15], [-3.35, 4.3], [-3.0, 3.2], [-2.6, 2.1], [-2.3, 1.2], [-1.8, .45], [-1.0, .16], [0, .14], [.9, .15]], R2 = []; for (let i = 0; i < RP.length - 1; i++) for (let k = 0; k < 6; k++) { const q = k / 6, [x0, y0] = RP[i], [x1, y1] = RP[i + 1], l = Math.hypot(x1 - x0, y1 - y0), n = i * 6 + k; R2.push({ p: [lerp(x0, x1, q), lerp(y0, y1, q), -18.05], a: .13, b: .13, u: [-(y1 - y0) / l, (x1 - x0) / l, 0], v: [0, 0, 1], ox: a => 1 + .16 * Math.abs(Math.sin(a * 1.5 + n * .42)) }); }
    brk.loft(R2, 14, { col: (s, k) => ((k + s * 1.2) % 6 + 6) % 6 < 1.1 ? '#6d5a35' : '#c4af7a', mat: [0, 0, 1.2], cap0: true, cap1: true });
    for (const [x, y, z, r] of [[-8.2, 8.8, -17.5, 1.5], [-11.4, 6.6, -18.5, 1.1], [7.6, 8.4, -18, 1.3], [11.4, 6.2, -17.4, 1.7], [13.8, 9.4, -16, 1.0], [-13.2, 3.0, -12.6, 1.4], [-16.2, 5.4, -7.5, 1.6], [16.4, 4.4, -7.2, 1.5], [-5.2, 8.2, -20, .8], [6.8, 9.4, -21, .8], [-17, 3.6, 5.5, 1.4], [17.2, 5.6, 4.4, 1.2]]) { const e = rt(rr(-.35, .35), 0, rr(0, 6)); flo.loft([[.30, .72], [.24, .96], [-.05, 1], [-.42, .62], [-.80, .22]].map(([h, k]) => ({ p: [x + e[1][0] * h * r, y + e[1][1] * h * r, z + e[1][2] * h * r], a: r * k, b: r * k * .72, u: e[0], v: e[2], ox: t => 1 + .16 * Math.sin(t * 3 + x) + .10 * Math.sin(t * 5 + y) })), 9, { col: k => k < 1 ? lt : k < 3 ? st : sd, mat: [0, 0, 1.4], flat: true, cap0: true, cap1: true }); }
  }
  for (const s of [-1, 1]) for (const [x, z] of [[6.4, -17.0], [17.0, 5.4], [17.4, -5.6]]) { // stone lanterns
    const q = s * x; b.box([q, .15, z], [.55, .15, .55], { col: st }); b.box([q, .8, z], [.18, .55, .18], { col: sd }); b.box([q, 1.42, z], [.42, .10, .42], { col: st }); b.box([q, 1.75, z], [.24, .24, .24], { col: '#ff9a3c', mat: [.9, 0, .8] });
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box([q + i * .25, 1.75, z + k * .25], [.05, .25, .05], { col: sd }); b.box([q, 2.08, z], [.58, .10, .58], { col: st, bev: .8 }); b.box([q, 2.26, z], [.26, .12, .26], { col: sd, bev: .8 });
  }
  for (let i = 0; i < 26; i++) { const a = rr(0, TAU), r = rr(14.6, 21), s = rr(.18, .7); b.box([Math.sin(a) * r, s * .4, Math.cos(a) * r], [s, s * .7, s * rr(.6, 1.2)], { col: pick([st, sd, lt]), ax: (() => { const q = rr(0, 6); return [[Math.cos(q), .2, Math.sin(q)], [-.15, 1, 0], [-Math.sin(q), 0, Math.cos(q)]]; })() }); }
  // banner poles
  Arena.bn = [[-8.6, -15.6], [9.4, -15.2], [-15.4, -8.2], [15.8, 1.2], [-15.9, 2.6], [13.0, 11.0], [-12.2, 12.0]].map(([x, z], i) => ({ x, z, yaw: Math.atan2(-x, -z), c: i & 1 }));
  for (const q of Arena.bn) { b.loft([0, 1.6, 3.2, 4.8, 6.3].map((y, i) => ({ p: [q.x, y, q.z], a: .055 - i * .005, b: .055 - i * .005 })), 7, { col: '#20232a', mat: [0, .2, 1.2], cap1: true }); b.box([q.x, .18, q.z], [.26, .18, .26], { col: st }); const cx = Math.cos(q.yaw), sx = Math.sin(q.yaw); b.box([q.x + cx * .55, 6.12, q.z - sx * .55], [.62, .035, .035], { ax: [[cx, 0, -sx], [0, 1, 0], [sx, 0, cx]], col: '#20232a', mat: [0, .2, 1.2] }); b.box([q.x, 6.42, q.z], [.075, .12, .075], { col: '#c9973f', mat: [.1, .6, 1.2], bev: .6 }); }
  // trunks of the red maples
  const pads = [], tree = (x, z, s, sd_) => {
    let q = sd_ * 7919 + 13; const h = (a, c) => { q = (q * 16807) % 2147483647; return a + q / 2147483647 * (c - a); }; const ln = h(-.5, .5), l2 = h(-.5, .5), P = t => [x + (Math.sin(t * 3.0 + sd_) * .55 + ln * t * 1.6) * s, t * 4.4 * s, z + (Math.cos(t * 2.4 + sd_) * .45 + l2 * t * 1.4) * s];
    b.loft([0, .05, .14, .28, .44, .60, .76, .90, 1].map(t => ({ p: P(t), a: (.50 * Math.pow(1 - t, 1.5) + .10 + (t < .06 ? .34 * (1 - t / .06) : 0)) * s, b: (.44 * Math.pow(1 - t, 1.5) + .09 + (t < .06 ? .30 * (1 - t / .06) : 0)) * s, ox: a => 1 + .10 * Math.sin(a * 5 + t * 9) })), 14, { col: k => k & 1 ? '#2b2026' : '#352830', mat: [0, 0, 1.6] });
    for (let i = 0; i < 6; i++) { const t = .46 + i * .095, a = i * 2.4 + sd_, L = h(1.5, 2.4) * s * (1.25 - t * .45), p = P(t), dx = Math.cos(a), dz = Math.sin(a), e = [p[0] + dx * L * .92, p[1] + L * .42, p[2] + dz * L * .92]; b.spike(p, [dx, .75, dz], [dx, -.05, dz], L * 1.08, .15 * s, { col: () => '#2b2026', mat: () => [0, 0, 1.4], seg: 6 }); for (let k = 0; k < 5; k++) pads.push([e[0] + h(-.85, .85) * s, e[1] + h(-.10, .42) * s, e[2] + h(-.85, .85) * s, h(.62, 1.10) * s]); }
    const t = P(1); for (let k = 0; k < 6; k++) pads.push([t[0] + h(-.8, .8) * s, t[1] + h(.1, .9) * s, t[2] + h(-.8, .8) * s, h(.75, 1.15) * s]);
  };
  tree(-12.6, -13.0, 1.28, 1); tree(13.6, -11.6, 1.12, 2); tree(-17.4, .2, .95, 3); tree(9.2, 15.0, 1.05, 4); tree(-9.4, 15.4, 1.12, 5);
  // distant islands, spires and gates
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + .32, r = rr(52, 92), x = Math.sin(a) * r, z = -Math.cos(a) * r, y = rr(-7, 7), s = rr(3.5, 9);
    b.loft([[.4, .3], [.2, .85], [0, 1], [-.35, .78], [-1, .42], [-1.7, .06]].map(([q, k]) => ({ p: [x, y + q * s, z], a: s * k, b: s * k, ox: t => 1 + .16 * Math.sin(t * 5 + i) + .08 * Math.sin(t * 11) })), 14, { col: s_ => s_ < 2 ? '#24424a' : '#182c34', mat: [0, 0, 2.6], flat: true });
    if (i % 3 === 0) torii(x, z, .7, a);
  }
  const g = b.geo(false), fu = { uShade: { value: v3(.34, .42, .56) }, uAura: { value: v3() }, uPow: { value: 0 }, uFlash: { value: 0 }, uFlashC: { value: v3() }, uInk: { value: 0 } };
  Arena.fu = fu;
  const propM = new THREE.ShaderMaterial({
    vertexShader: VS_SKIN(), uniforms: Object.assign(Mats.shared(), fu, { uNear: U.uNear, uTense: U.uTense }),
    fragmentShader: `varying vec3 vN,vW,vC,vM;varying float vZ;uniform float uNear,uTense;` + G_CEL + `void main(){
     float nf=smoothstep(uNear-1.5,uNear+.5,vZ);if(nf<.99){vec2 q=mod(floor(gl_FragCoord.xy),4.);float th=fract(q.x*.25+q.y*.5+q.x*q.y*.31);if(th>=nf)discard;}
     vec3 c=cel(vC,normalize(vN),normalize(cameraPosition-vW),vW,vM);float fg=smoothstep(24.,110.,vZ);vec3 fc=mix(vec3(.60,.33,.22),vec3(.07,.17,.215),smoothstep(-8.,16.,vW.y));fc=mix(fc,vec3(.16,.24,.33),uStorm);fc=mix(fc,vec3(.36,.05,.06),uBlood);c=mix(c,fc,fg*.82);
     gl_FragColor=vec4(c*(1.-uTense*.5),1.);}`
  });
  const outM = Mats.outline(Object.assign({}, fu, { uNear: U.uNear })); outM.fragmentShader = 'uniform float uNear;varying float vE;void main(){if(gl_FragCoord.w>1./max(uNear,.01))discard;gl_FragColor=vec4(.018,.026,.034,1.);}';
  Arena.props = new THREE.Group(); Arena.props.add(new THREE.Mesh(g, propM), new THREE.Mesh(g, outM)); Arena.props.children.forEach(m => m.frustumCulled = false); scene.add(Arena.props);
  for (const [n, q] of [['top', top], ['brk', brk], ['flo', flo]]) { const gq = q.geo(false), o = Arena[n] = new THREE.Group(); o.add(new THREE.Mesh(gq, propM), new THREE.Mesh(gq, outM)); o.children.forEach(m => m.frustumCulled = false); Arena.props.add(o); }

  /* everything soft around the shrine: foliage, banners, drifting leaves, lantern glow */
  Arena.air = new THREE.Group(); scene.add(Arena.air); const inst = (geo, mt, list, fn) => { const m = new THREE.InstancedMesh(geo, mt, list.length), M = new THREE.Matrix4(), o = new THREE.Object3D(); list.forEach((e, i) => { fn(o, e, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; Arena.air.add(m); return m; };
  const NF = `float nf=smoothstep(uNear-1.5,uNear+.5,vZ);if(nf<.99){vec2 q=mod(floor(gl_FragCoord.xy),4.);float th=fract(q.x*.25+q.y*.5+q.x*q.y*.31);if(th>=nf)discard;}`, uS = Object.assign(Mats.shared(), fu, { uNear: U.uNear, uTense: U.uTense, uT: U.uT, uBt: U.uBt });
  inst(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({ uniforms: uS,
    vertexShader: 'varying vec3 vN,vW,vO;varying float vZ,vS;uniform float uT;void main(){vec3 q=position;float b=1.+.16*sin(q.x*5.+instanceMatrix[3].x*3.)+.13*sin(q.z*6.+q.y*4.+instanceMatrix[3].z*2.);vec4 w=instanceMatrix*vec4(q*b,1.);vS=instanceMatrix[3].x*.7+instanceMatrix[3].z;w.x+=sin(uT*1.1+w.x*.6+w.y)*.05;w.y+=sin(uT*1.6+w.z)*.025;vO=q;vN=normalize(mat3(instanceMatrix)*q);vW=w.xyz;vec4 e=viewMatrix*w;vZ=-e.z;gl_Position=projectionMatrix*e;}',
    fragmentShader: 'varying vec3 vN,vW,vO;varying float vZ,vS;uniform float uNear,uTense,uT,uStorm,uBlood,uBolt;' + G_AA + G_NOISE + G_LIGHT + `void main(){${NF}
      vec3 n=normalize(vN),V=normalize(cameraPosition-vW);vec2 q=vec2(dot(vW,vec3(.80,.18,.58)),dot(vW,vec3(-.20,1.,.28)))*6.4;vec2 vo=voro(q),v2=voro(q*.42+vS);float lf=vo.y-vo.x,nv=dot(n,V);
      float rg=nv-(.30-vo.x*.40);if(rg<0.)discard;float d=dot(n,uL)*.95+(vn(q*.30+vS)-.5)*.45;
      vec3 c=mix(vec3(.085,.014,.036),vec3(.235,.028,.044),st(.0,d));c=mix(c,vec3(.42,.050,.046),st(.62,d));c=mix(c,vec3(.045,.012,.022),1.-st(.05,rg));
      c*=mix(vec3(1.),vec3(.58,.66,.86),uStorm);c*=mix(vec3(1.),vec3(1.12,.62,.66),uBlood);c+=c*vec3(.8,1.1,1.8)*uBolt;c+=fxl(vW,n)*(c*.9+.02);c+=mix(vec3(1.,.55,.28),vec3(.45,.60,.85),uStorm)*st(.62,1.-nv)*smoothstep(-.1,.6,dot(n,normalize(vec3(-.3,.5,-1.))))*.38;gl_FragColor=vec4(c*(1.-uTense*.5),1.);}`
  }), pads, (o, e, i) => { o.position.set(e[0], e[1], e[2]); o.scale.set(e[3] * .80, e[3] * .46, e[3] * .80); o.rotation.set(.12 * Math.sin(i), i * 1.7, .12 * Math.cos(i * 2)); });
  { // the leaves themselves: flat hands of colour laid over every mass, three tones and no more
    const L = []; let q = 4211; const h = () => (q = (q * 16807) % 2147483647) / 2147483647; const per = R.touch ? 12 : 20;
    pads.forEach(e => { for (let k = 0; k < per; k++) { const y = 1 - 2 * ((k + h()) / per), a = k * 2.39996 + h() * .9, r = Math.sqrt(Math.max(0, 1 - y * y)), g = .84 + h() * .24; L.push([e[0] + Math.cos(a) * r * e[3] * g, e[1] + y * e[3] * .58 * g, e[2] + Math.sin(a) * r * e[3] * g, .40 + h() * .20, Math.cos(a) * r, y * 1.5, Math.sin(a) * r, h()]); } });
    const up = v3(0, 0, 1), nv_ = v3();
    inst(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uS,
      vertexShader: 'varying vec2 u;varying vec3 vN,vW;varying float vZ,k;uniform float uT,uStorm;void main(){u=uv*2.-1.;vec3 o=instanceMatrix[3].xyz;k=fract(o.x*7.31+o.z*3.17+o.y*1.7);float t=uT*(1.4+uStorm*2.2);float g=k*6.283+.16*sin(t*1.3+k*20.),s=length(instanceMatrix[0].xyz);vec2 q=mat2(cos(g),sin(g),-sin(g),cos(g))*position.xy*s;o+=vec3(sin(uT*1.1+o.x*.6+o.y)*.05,sin(uT*1.6+o.z)*.025,0.);vN=normalize(mat3(instanceMatrix)*vec3(0.,0.,1.));vW=o;vec4 e=viewMatrix*vec4(o,1.);e.xy+=q;vZ=-e.z;gl_Position=projectionMatrix*e;}',
      fragmentShader: 'varying vec2 u;varying vec3 vN,vW;varying float vZ,k;uniform float uNear,uTense,uT,uStorm,uBlood,uBolt;' + G_AA + G_NOISE + G_LIGHT + `void main(){${NF}
        // a spray of small pointed leaves on every card, so the edge of the crown is eaten into and never a ball
        float al=0.,tn=0.;for(int i=0;i<6;i++){float fi=float(i),g=fi*2.39996+k*31.;vec2 o=vec2(cos(g),sin(g))*(.10+.48*fract(fi*.618+k*7.));vec2 d=u-o;float s=.42+.12*fract(k*13.+fi*.37),g2=g+k*9.;d=mat2(cos(g2),sin(g2),-sin(g2),cos(g2))*d/s;float a=atan(d.x,d.y),r=length(d),tr=abs(fract(a*.79577)-.5)*2.;if(r<(.40+.54*tr)*(.76+.24*cos(a))){al=1.;tn=fract(k*5.7+fi*.29);}}
        if(al<.5)discard;
        float d=dot(vN,uL)*.80+vN.y*.30+(tn-.5)*.34;vec3 c=mix(vec3(.105,.014,.030),vec3(.33,.034,.040),st(.02,d));c=mix(c,vec3(.64,.092,.050),st(.58,d));c=mix(c,vec3(.90,.26,.075),st(.93,d));
        c*=mix(vec3(1.),vec3(.58,.66,.86),uStorm);c*=mix(vec3(1.),vec3(1.0,.60,.68),uBlood);c+=c*vec3(.8,1.1,1.8)*uBolt;c+=fxl(vW,vN)*(c*.9+.02);gl_FragColor=vec4(c*(1.-uTense*.5),1.);}` }), L, (o, e) => { o.position.set(e[0], e[1], e[2]); nv_.set(e[4], e[5], e[6]).normalize(); o.quaternion.setFromUnitVectors(up, nv_); o.rotateZ(PI + (e[7] - .5) * 2.4); o.rotateX((e[7] * 7 % 1 - .5) * .8); o.scale.setScalar(e[3]); });
  }
  { // banners: 修羅 on crimson or bone
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1024; const g_ = cv.getContext('2d'); g_.fillStyle = '#000'; g_.fillRect(0, 0, 256, 1024); g_.fillStyle = '#f00'; g_.textAlign = 'center'; g_.textBaseline = 'middle'; g_.font = '184px "Reggae One","Noto Serif JP","Hiragino Mincho ProN",serif'; g_.fillText('修', 128, 470); g_.fillText('羅', 128, 690);
    g_.strokeStyle = '#f00'; g_.lineWidth = 12; g_.beginPath(); g_.arc(128, 215, 74, 0, TAU); g_.stroke(); g_.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 - PI / 2; g_.moveTo(128, 215); g_.lineTo(128 + Math.cos(a) * 70, 215 + Math.sin(a) * 70); } g_.stroke(); g_.fillStyle = '#0f0'; g_.fillRect(0, 0, 256, 60); g_.fillRect(0, 900, 256, 34);
    const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4;
    const bm = inst(new THREE.PlaneGeometry(1.05, 4.5, 6, 22).translate(.56, -2.25, 0), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: Object.assign({ tB: { value: tx } }, uS),
      vertexShader: 'varying vec2 vU;varying vec3 vN,vW;varying float vZ,vK;uniform float uT,uStorm;void main(){vU=uv;float f=1.-uv.y,x=uv.x;vK=instanceMatrix[3].x;float t=uT*(2.1+uStorm*2.4)+vK;float a=(.05+.34*f)*(1.+uStorm*.55);vec3 q=position;float ph=q.y*1.7+x*1.3+t;q.z+=sin(ph)*a*(.35+x*.65)+f*f*.55;q.x+=cos(ph*.7)*.05*f;float dz=cos(ph)*1.7*a*(.35+x*.65)-f*.24;vec3 nl=normalize(vec3(-cos(ph)*1.3*a*(.35+x*.65)-sin(ph)*a*.62,-dz,1.));vec4 w=instanceMatrix*vec4(q,1.);vN=mat3(instanceMatrix)*nl;vW=w.xyz;vec4 e=viewMatrix*w;vZ=-e.z;gl_Position=projectionMatrix*e;}',
      fragmentShader: 'varying vec2 vU;varying vec3 vN,vW;varying float vZ,vK;uniform float uNear,uTense,uT,uStorm,uBlood,uBolt;uniform sampler2D tB;' + G_AA + G_NOISE + G_LIGHT + `void main(){${NF}
        float tr=vU.y-.012-.05*vn(vec2(vU.x*9.+vK,vK))-.035*step(.6,vn(vec2(vU.x*23.,vK*3.)));if(tr<0.)discard;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);vec4 t=texture2D(tB,vec2(gl_FrontFacing?vU.x:1.-vU.x,vU.y));float k=step(.5,fract(vK*.37+.2));
        vec3 b=mix(vec3(.55,.070,.055),vec3(.80,.74,.64),k);vec3 i=mix(vec3(.90,.84,.72),vec3(.13,.05,.06),k);b=mix(b,i,t.r);b=mix(b,mix(vec3(.80,.58,.24),vec3(.62,.09,.06),k),t.g*(1.-t.r));float d=dot(n,uL);vec3 c=b*mix(vec3(.42,.42,.58),vec3(1.05,1.,.95),st(.10,d));c*=mix(.78,1.,st(-.35,d));c*=mix(vec3(1.),vec3(.60,.70,.88),uStorm)*mix(vec3(1.),vec3(1.1,.66,.66),uBlood)*(1.+uBolt);float e=min(min(vU.x,1.-vU.x)*1.05,tr*4.5);c=mix(c,vec3(.02,.014,.02),1.-st(.022,e));c+=fxl(vW,n)*(b*.8+.05);gl_FragColor=vec4(c*(1.-uTense*.5),1.);}` }), Arena.bn, (o, e) => { o.position.set(e.x, 6.08, e.z); o.rotation.set(0, e.yaw, 0); o.scale.setScalar(1); });
  }
  { // leaves on the wind
    const L = []; for (let i = 0; i < 150; i++) L.push([rnd(-17, 17), rnd(0, 11), rnd(-17, 17), rnd(.07, .13)]);
    inst(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uS,
      vertexShader: 'varying vec2 u;varying float k,vZ,l;uniform float uT,uBlood,uStorm;uniform vec3 uL;void main(){u=uv*2.-1.;vec3 o=instanceMatrix[3].xyz;float s=length(instanceMatrix[0].xyz);k=fract(o.x*7.31+o.z*3.17);float t=uT*(.55+.5*k);o.y=mod(o.y+(uBlood>.5?t*1.5:-t),11.)-.05;o.x=mod(o.x+uT*(1.1+k)*(1.+step(.5,uStorm)*1.8)+sin(t*1.9+k*9.)*.8+17.,34.)-17.;o.z=mod(o.z+uT*.35+cos(t*1.6+k*5.)*.7+17.,34.)-17.;float a=t*3.1+k*20.,b=t*2.3+k*11.;vec3 q=vec3(position.xy*s,0.);q.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz;q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz;vec3 n=vec3(sin(b)*cos(a),-sin(a),cos(b)*cos(a));l=abs(dot(n,uL));vec4 e=viewMatrix*vec4(o+q,1.);vZ=-e.z;gl_Position=projectionMatrix*e;}',
      fragmentShader: 'varying vec2 u;varying float k,vZ,l;uniform float uTense,uBlood,uStorm,uT;void main(){if(vZ<4.6)discard;float a=atan(u.y,u.x),r=length(u);float tr=1.-abs(fract(a*.79577)-.5)*2.;float lf=(.50+.48*tr)*(.76+.24*cos(a));lf=max(lf,.95*step(3.07,abs(a)));if(r>lf)discard;vec3 c=mix(vec3(.66,.08,.045),vec3(.98,.40,.09),step(.6,k));c*=l>.35?1.15:.62;c*=1.-.3*step(abs(fract(a*.79577)-.5)*r,.03);c*=1.-uStorm*.35;c=mix(c,mix(vec3(1.5,.22,.04),vec3(2.1,1.1,.35),smoothstep(.55,.0,r))*(.75+.45*sin(uT*5.+k*40.)),uBlood);gl_FragColor=vec4(c*(1.-uTense*.5),1.);}' }), L, (o, e) => { o.position.set(e[0], e[1], e[2]); o.scale.setScalar(e[3]); o.rotation.set(0, 0, 0); });
    const gl = []; for (const q of [-1, 1]) for (const [x, z] of [[6.4, -17.0], [17.0, 5.4], [17.4, -5.6]]) gl.push([q * x, 1.75, z]);
    const gm_ = inst(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uS, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;vec4 e=viewMatrix*vec4(instanceMatrix[3].xyz,1.);e.xy+=position.xy*1.5;e.z+=.6;gl_Position=projectionMatrix*e;}', fragmentShader: 'varying vec2 u;uniform float uBt,uT,uTense;void main(){float r=length(u);float g=pow(max(0.,1.-r),2.6)*(.55+.22*uBt+.05*sin(uT*9.));gl_FragColor=vec4(vec3(1.,.50,.17)*g*(1.-uTense*.6),1.);}' }), gl, (o, e) => { o.position.set(e[0], e[1], e[2]); o.scale.setScalar(1); o.rotation.set(0, 0, 0); }); gm_.renderOrder = 4;
  }

  { // round two: rain leaning on the wind, and the rings it leaves
    const mkI = (n, plane) => { const g_ = new THREE.InstancedBufferGeometry(); g_.setAttribute('position', plane.attributes.position); g_.setAttribute('uv', plane.attributes.uv); g_.setIndex(plane.index); const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g_.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 3)); g_.instanceCount = n; return g_; };
    const uR = { uT: U.uT, uStorm: U.uStorm, uBolt: U.uBolt, uC: { value: v3() } }, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uR };
    const rn = new THREE.Mesh(mkI(R.touch ? 420 : 900, new THREE.PlaneGeometry(1, 1)), new THREE.ShaderMaterial(Object.assign({}, add, {
      vertexShader: 'attribute vec3 iS;varying vec2 u;varying float f;uniform float uT;uniform vec3 uC;void main(){u=uv;vec3 w=normalize(vec3(.20,-1.,.06));float sp=15.+7.*iS.z;vec3 o;o.y=mod(iS.y*13.-uT*sp,13.);float dn=13.-o.y;o.x=mod(iS.x*24.+dn*.20-uC.x,24.)-12.+uC.x;o.z=mod(iS.z*24.*7.3+dn*.06-uC.z,24.)-12.+uC.z;vec3 s=normalize(cross(w,cameraPosition-o));float d=distance(o,cameraPosition);f=smoothstep(.8,2.6,d)*smoothstep(22.,9.,d);o+=w*position.y*(.36+.34*iS.x)+s*position.x*(.0055+d*.0009);gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}',
      fragmentShader: 'varying vec2 u;varying float f;uniform float uStorm,uBolt;void main(){gl_FragColor=vec4(vec3(.50,.66,.82)*(1.-abs(u.x*2.-1.))*smoothstep(0.,.3,u.y)*smoothstep(1.,.6,u.y)*f*uStorm*(.55+uBolt*1.6),1.);}' })));
    const sp = new THREE.Mesh(mkI(R.touch ? 90 : 190, new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2)), new THREE.ShaderMaterial(Object.assign({}, add, {
      vertexShader: 'attribute vec3 iS;varying vec2 u;varying float k;uniform float uT;uniform vec3 uC;float h(float n){return fract(sin(n)*43758.5453);}void main(){u=uv*2.-1.;float t=uT*2.6+iS.x*9.,n=floor(t);k=fract(t);vec3 o=vec3(h(n*1.7+iS.y*91.)*22.-11.,.022,h(n*2.3+iS.z*57.)*22.-11.);o+=position*(.03+k*.15);gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}',
      fragmentShader: 'varying vec2 u;varying float k;uniform float uStorm;void main(){float r=length(u);float a=smoothstep(.62,.80,r)*smoothstep(1.,.88,r);gl_FragColor=vec4(vec3(.50,.66,.80)*a*(1.-k)*uStorm*.75,1.);}' })));
    for (const m of [rn, sp]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 8; scene.add(m); } Arena.rain = [rn, sp]; Arena.rainC = uR.uC.value;
  }
  { // a roped ring of stone posts marks the edge; being thrown through one breaks it for the rest of the match
    const P = new Builder(); P.loft([[0, .20], [.10, .20], [.14, .155], [.78, .135], [.84, .165], [.94, .165], [1.04, .05]].map(([y, r]) => ({ p: [0, y, 0], a: r, b: r })), 8, { col: k => k === 3 ? '#7a2018' : k < 2 ? sd : k > 3 ? lt : st, flat: true, mat: [0, 0, 1.3], cap1: true });
    const L = 2 * (Arena.R + 1.1) * Math.sin(PI / 20), Q = new Builder(), sag = t => .70 - .17 * (1 - (t * 2 - 1) ** 2);
    Q.loft([0, .125, .25, .375, .5, .625, .75, .875, 1].map(t => ({ p: [(t - .5) * L, sag(t), 0], a: .036, b: .036, u: [0, 0, 1], v: [0, 1, 0] })), 6, { col: k => k & 1 ? '#a8946a' : '#c2ae80', mat: [0, 0, 1] });
    for (const t of [.22, .5, .78]) for (let k = 0; k < 3; k++) Q.box([(t - .5) * L + (k & 1 ? .035 : -.01), sag(t) - .09 - k * .085, .006], [.045, .046, .004], { col: '#e8e2d4', mat: [0, 0, .8], bev: .05 });
    const N = 20, gp = P.geo(false), gq = Q.geo(false), mk = (g_, m) => { const o = new THREE.InstancedMesh(g_, m, N); o.frustumCulled = false; Arena.props.add(o); return o; }; Arena.post = { N, hp: new Uint8Array(N).fill(1), m: [mk(gp, propM), mk(gp, outM)], q: [mk(gq, propM), mk(gq, outM)] }; Arena.post.m[1].instanceMatrix = Arena.post.m[0].instanceMatrix; Arena.post.q[1].instanceMatrix = Arena.post.q[0].instanceMatrix; Arena.fix();
  }

  /* cloud sea */
  Arena.sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: Object.assign({}, sh),
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,-9.,0.),1.);}',
    fragmentShader: `varying vec3 p;uniform float uT,uRA,uRB,uStorm,uBlood,uBolt;` + G_NOISE + `void main(){vec2 q=p.xz*.035+vec2(uT*.02,0.);float w=fbm(q+fbm(q*2.+uT*.02)*1.3);float r=length(p.xz);
     float w2=fbm(q+vec2(-.10,.16)+fbm(q*2.+uT*.02)*1.3);vec3 c=mix(vec3(.10,.20,.24),vec3(.20,.31,.34),smoothstep(.455,.465,w));c=mix(c,vec3(.52,.44,.38),smoothstep(.595,.605,w));c+=vec3(.42,.26,.15)*smoothstep(.02,.05,w-w2)*smoothstep(.45,.5,w);c=mix(c,vec3(.80,.40,.22),smoothstep(60.,190.,r)*.75);c=mix(c,vec3(c.r*.34+c.b*.12,c.g*.55+c.r*.14,c.b*.82+c.r*.22)*.85+vec3(.25,.35,.6)*uBolt*.5,uStorm);c=mix(c,vec3(c.r*1.05+c.g*.28,c.g*.20+c.r*.04,c.b*.42+c.r*.12),uBlood);gl_FragColor=vec4(c,smoothstep(.28,.4,w+smoothstep(30.,120.,r)*.3)*(1.-max(uRA,uRB)));}`
  })); Arena.sea.renderOrder = -4; scene.add(Arena.sea);

  /* cinder realm: a field of planted blades */
  const k = new Builder(); k.box([0, .62, 0], [.035, .62, .008], { col: '#a9b0b6', mat: [0, .8, 1.2], bev: .2 }); k.box([0, .62, 0], [.010, .58, .010], { col: '#ff5a1e', mat: [.7, 0, .4], bev: .2 }); k.box([0, 1.27, 0], [.10, .016, .05], { col: '#a87830' }); k.box([0, 1.45, 0], [.019, .17, .022], { col: '#1a1216' });
  const N = 420, im = Arena.blades = new THREE.InstancedMesh(k.geo(false), new THREE.ShaderMaterial({ vertexShader: VS_SKIN(), uniforms: Object.assign(Mats.shared(), fu, { uTense: U.uTense }), fragmentShader: `varying vec3 vN,vW,vC,vM;varying float vZ;uniform float uTense;` + G_CEL + `void main(){vec3 c=cel(vC,normalize(vN),normalize(cameraPosition-vW),vW,vM);gl_FragColor=vec4(mix(c,vec3(.75,.12,.05),smoothstep(18.,75.,vZ)*.8)*(1.-uTense*.5),1.);}` }), N);
  im.frustumCulled = false; im.visible = false; scene.add(im);
  Arena.bl = []; for (let i = 0; i < N; i++) { const a = i * 2.39996, r = 3.2 + Math.sqrt(i / N) * 38; Arena.bl.push({ x: Math.cos(a) * r + rnd(-.5, .5), z: Math.sin(a) * r + rnd(-.5, .5), rx: rnd(-.32, .32), rz: rnd(-.32, .32), ry: rnd(TAU), s: rnd(.8, 1.5), r }); }
  /* zenith realm: drifting monoliths */
  const m = new Builder(); m.box([0, 0, 0], [.5, 2.2, .5], { col: '#15122e', mat: [0, .9, 1.6], bev: .12 }); m.box([0, 0, .5], [.05, 1.7, .02], { col: '#9a86ff', mat: [.9, 0, 0], bev: .2 }); m.box([0, 0, -.5], [.05, 1.7, .02], { col: '#9a86ff', mat: [.9, 0, 0], bev: .2 });
  const mo = Arena.mono = new THREE.InstancedMesh(m.geo(false), im.material.clone(), 44); mo.material.uniforms = Object.assign(Mats.shared(), fu, { uTense: U.uTense }); mo.material.fragmentShader = im.material.fragmentShader.replace('vec3(.75,.12,.05)', 'vec3(.10,.07,.30)');
  mo.frustumCulled = false; mo.visible = false; scene.add(mo);
  Arena.mo = []; for (let i = 0; i < 44; i++) { const a = i * 2.39996, r = 13 + Math.sqrt(i / 44) * 34; Arena.mo.push({ a, r, y: rnd(-1, 11), s: rnd(.5, 1.7), ry: rnd(TAU), p: rnd(TAU) }); }

  /* invisible barrier that lights up when somebody is thrown into it */
  Arena.wall = new THREE.Mesh(new THREE.CylinderGeometry(Arena.R + 1, Arena.R + 1, 9, 96, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, a: { value: 0 }, c: { value: v3(1, .5, .2) }, h: { value: v3() } },
    vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 p;uniform float uT,a;uniform vec3 c,h;` + G_NOISE + `void main(){float d=distance(p,h);vec2 q=vec2(atan(p.x,p.z)*12.,p.y);vec2 v=voro(q*1.3);float e=smoothstep(.10,.02,v.y-v.x);float w=smoothstep(.5,.0,abs(d-(1.-a)*7.));gl_FragColor=vec4(c*(e*(w*2.+smoothstep(4.,0.,d)*a)+w*.35)*a,1.);}`
  })); Arena.wall.position.y = 4.5; Arena.wall.visible = false; Arena.wall.renderOrder = 6; scene.add(Arena.wall);
};

const _m4 = new THREE.Matrix4(), _qt = new THREE.Quaternion(), _eu = new THREE.Euler(), _p = v3(), _s = v3();
/* rise: how far the planted blades have lifted; aim: point they turn toward */
Arena.realm = (kind, rise = 0, aim = null, t = 0) => {
  Arena.blades.visible = kind === 'A'; Arena.mono.visible = kind === 'B';
  if (kind === 'A') { Arena.bl.forEach((b, i) => { const up = rise * (b.r < 14 ? 1 : .55) * (2.4 + (i % 7) * .5); _p.set(b.x, up + Math.sin(t * 2 + i) * .1 * rise, b.z); _qt.setFromEuler(_eu.set(b.rx, b.ry, b.rz)); if (aim && rise > .3) { const d = _s.copy(aim).sub(_p).normalize().negate(); const q = new THREE.Quaternion().setFromUnitVectors(UP, d); _qt.slerp(q, sstep(.3, 1, rise)); } _m4.compose(_p, _qt, _s.setScalar(b.s * sstep(2.2, 4.2, Math.hypot(b.x - R.cam.position.x, b.z - R.cam.position.z)))); Arena.blades.setMatrixAt(i, _m4); }); Arena.blades.instanceMatrix.needsUpdate = true; }
  if (kind === 'B') { Arena.mo.forEach((b, i) => { const a = b.a + t * .12 * (1 + rise * 6), r = b.r * (1 - rise * .25); _p.set(Math.cos(a) * r, b.y + Math.sin(t + b.p) * .5, Math.sin(a) * r); _qt.setFromEuler(_eu.set(Math.sin(t * .3 + b.p) * .3, b.ry + t * .2, Math.cos(t * .27 + b.p) * .3)); _m4.compose(_p, _qt, _s.set(b.s, b.s, b.s)); Arena.mono.setMatrixAt(i, _m4); }); Arena.mono.instanceMatrix.needsUpdate = true; }
};
/* posts: rebuild the matrices from what is still standing */
Arena.postAt = (i, out) => { const a = (i + .5) / Arena.post.N * TAU, r = Arena.R + 1.1; return out.set(Math.sin(a) * r, 0, Math.cos(a) * r); };
Arena.fix = all => {
  const q = Arena.post; if (all) q.hp.fill(1);
  for (let i = 0; i < q.N; i++) { const a = (i + .5) / q.N * TAU, b = (i + 1) / q.N * TAU, r = Arena.R + 1.1, up = q.hp[i], nx = q.hp[(i + 1) % q.N]; Arena.postAt(i, _p); _qt.setFromEuler(_eu.set(up ? 0 : .10, a, up ? 0 : .08)); _m4.compose(_p, _qt, _s.set(1, up ? 1 : .30, 1)); q.m[0].setMatrixAt(i, _m4); const rr = r * Math.cos(PI / q.N); _p.set(Math.sin(b) * rr, 0, Math.cos(b) * rr); _qt.setFromEuler(_eu.set(0, b, 0)); _m4.compose(_p, _qt, _s.setScalar(up && nx ? 1 : 0)); q.q[0].setMatrixAt(i, _m4); }
  q.m[0].instanceMatrix.needsUpdate = q.q[0].instanceMatrix.needsUpdate = true;
};
Arena.smash = p => {
  const q = Arena.post, a = Math.atan2(p.x, p.z); let n = 0;
  for (let i = 0; i < q.N; i++) { if (!q.hp[i] || Math.abs(angDiff((i + .5) / q.N * TAU, a)) > .24) continue; q.hp[i] = 0; n++; Arena.postAt(i, _p); const w = _p.clone(), o = w.clone().normalize(); for (let k = 0; k < 9; k++) FX.rock(v3(w.x + rnd(-.15, .15), .25 + k * .09, w.z + rnd(-.15, .15)), v3(o.x * rnd(1, 6) + rnd(-2, 2), rnd(2, 7), o.z * rnd(1, 6) + rnd(-2, 2)), rnd(.06, .16), rnd(1, 1.9)); FX.puff(w, 7, .6, FX.dustC, 3, 1.3); }
  if (n) Arena.fix();
};
/* the weather turns with the score: dusk, then a storm, then a red moon */
Arena.st = 0; Arena.stage = (n, now) => { Arena.st = n; if (now) { Arena.sv = [n === 1 ? 1 : 0, n === 2 ? 1 : 0]; } Arena.bt = rnd(1.5, 3); };
Arena.sv = [0, 0]; Arena.bt = 3;
const BOLT_C = [v3(.25, .40, 1.1), v3(.75, .90, 1.6), v3(2, 2.1, 2.4)];
Arena.weather = (dt, k) => {
  const v = Arena.sv; v[0] = damp(v[0], Arena.st === 1 ? 1 : 0, 1.4, dt); v[1] = damp(v[1], Arena.st === 2 ? 1 : 0, 1.4, dt); const q = 1 - sstep(0, .6, k); U.uStorm.value = v[0] * q; U.uBlood.value = v[1] * q;
  U.uBolt.value = Math.max(0, U.uBolt.value - dt * (.6 + U.uBolt.value * 2.6)); for (const m of Arena.rain) m.visible = U.uStorm.value > .03; if (Arena.rain[0].visible) Arena.rainC.copy(R.cam.position).setY(0).multiplyScalar(.45);
  // never two strokes close together
  if (v[0] > .6 && k < .1 && dt && (Arena.bt -= dt) < 0) { Arena.bt = rnd(4.5, 9); const a = Math.atan2(-R.cam.position.x, -R.cam.position.z) + rnd(-.65, .65); U.uBoltD.value.set(Math.sin(a), .30, Math.cos(a)).normalize(); U.uBolt.value = Opt.calm ? .25 : .85; if (!Opt.calm) FX.bolt(v3(Math.sin(a) * 78, 40, Math.cos(a) * 78), v3(Math.sin(a + rnd(-.12, .12)) * 78, 5, Math.cos(a + rnd(-.12, .12)) * 78), BOLT_C, .55, .42, 1.7); if (Snd.rumble) Snd.rumble(); }
  FX.dustC.set(lerp(lerp(.50, .38, v[0]), .40, v[1]), lerp(lerp(.45, .48, v[0]), .25, v[1]), lerp(lerp(.42, .56, v[0]), .24, v[1]));
  // what the light shafts come from
  const s = R.sun; if (U.uRA.value > .5) { s.d.set(-.12, .36, -1); s.c.set(1.0, .30, .08); s.k = .55; } else if (U.uRB.value > .5) { s.d.set(0, .62, -.8); s.c.set(.55, .45, 1.1); s.k = .55; } else { s.d.set(-.30, .30, -1); s.c.set(lerp(lerp(1.0, .45, v[0]), 1.0, v[1]), lerp(lerp(.70, .60, v[0]), .16, v[1]), lerp(lerp(.40, .72, v[0]), .08, v[1])); s.k = (1.05 - v[0] * .35 + v[1] * .3) * (1 - Math.max(U.uRA.value, U.uRB.value)); }
};
Arena.hitWall = (p, c) => { if (!G.mute) Arena.smash(p); Arena.wall.visible = true; const u = Arena.wall.material.uniforms; u.a.value = 1; u.h.value.copy(p); u.c.value.copy(c); };
Arena.update = dt => {
  { const q = Arena.gm.uniforms.uPl.value, [a, b] = G.f || []; if (a && b) { const A = a.vp || a.pos, C = b.vp || b.pos; q.set(A.x, A.z, C.x, C.z); const w = Arena.gm.uniforms; w.uPh.value.set(A.y, C.y); [a, b].forEach((f, i) => { if (f.id === 'kagari') { w.uPa.value[i].set(.06, .05, .08); w.uPb.value[i].set(.36, .11, .07); } else { w.uPa.value[i].set(.07, .08, .20); w.uPb.value[i].set(.40, .42, .58); } }); } }
  const k = Math.max(U.uRA.value, U.uRB.value); Arena.weather(dt, k); Arena.props.visible = Arena.air.visible = k < .6; Arena.sea.visible = k < .98; { const z = Arena.sv[1] > .5; Arena.top.visible = !z; Arena.brk.visible = Arena.flo.visible = z; Arena.flo.position.y = Math.sin(U.uT.value * .55) * .22; }
  const u = Arena.wall.material.uniforms; if (u.a.value > 0) { u.a.value = Math.max(0, u.a.value - dt * 1.5); if (!u.a.value) Arena.wall.visible = false; }
};
