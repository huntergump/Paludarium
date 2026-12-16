// School register indices match fishData.ts. UVs run from snout to tail
// wrist (x), and belly to back (y). Keep the markings on the flexing skin.
export const markings=`
  float dash(float v,float w){return 1.-smoothstep(w,w+.023,abs(v));}
  float spot(vec2 xy,float r){return 1.-smoothstep(r,r+.055,length(xy));}
  float dots(vec2 xy,float r){
    xy.x+=mod(floor(xy.y),2.)*.5;
    return spot(fract(xy)-.5,r);
  }
  const vec3 soot=vec3(.056,.05,.107);
  const vec3 cream=vec3(1.,.96,.74);
  const vec3 scarlet=vec3(1.,.14,.105);
  const vec3 pool=vec3(.14,.95,.94);

  vec3 paint(vec3 c,int id,vec2 st,vec3 pos){
    float x=st.x,y=st.y,z=pos.z;
    float ripple=noise(st*vec2(24.,4.))-.5;
    float u=x+.017*ripple;
    c*=1.-.16*smoothstep(.45,1.,y);
    c=mix(c,cream,.23*smoothstep(.37,.9,-y));
    if(id==0){
      c=mix(c,vec3(.29,.12,.085),smoothstep(.18,.33,sin(33.*u-4.*abs(y)+3.*ripple))*step(y,.36));
      c=mix(c,cream,dash(y-.39,.065));
    }else if(id==1){
      c=mix(c,soot,smoothstep(.11,.3,sin(26.*u+.4)));
    }else if(id==2){
      c=mix(c,vec3(.21,.09,.035),smoothstep(.52,.62,noise(st*vec2(17.,3.))));
      c=mix(c,soot,.72*dash(y+.12+sin(x*12.)*.15,.07));
    }else if(id==3){
      c=mix(c,vec3(.035,.18,.47),smoothstep(-.12,.19,cos(y*13.+u*.65))*smoothstep(.15,.31,x));
    }else if(id==4){
      c=mix(c,scarlet,smoothstep(.42,.52,x)*step(-.9,y));
      c=mix(c,vec3(.03,.14,.38),smoothstep(.1,.21,y));
      c=mix(c,pool*1.26,dash(y-.17,.17));
    }else if(id==5){
      c=mix(c,soot,step(.45+.057*y,u)*smoothstep(-.03,.01,1.-u-abs(y-.12)*.64));
    }else if(id==6){
      c=mix(c,soot,max(dash(u+.045*y-.17,.064),spot(vec2(6.*(u-.875),y),.82)));
    }else if(id==7){
      c=mix(c,vec3(.155,.076,.12),smoothstep(-.22,.14,cos(u*59.+.6*sin(y*4.))+.5*y));
    }else if(id==8){
      float maze=noise(vec2(x*21.,(y+z*6.)*6.));
      c=mix(vec3(.035,.185,.16),c,dash(maze-.52,.092));
    }else if(id==9){
      c=mix(c,cream,dash(y,.076));
    }else if(id==10){
      c=mix(c,vec3(.24,.235,.048),smoothstep(.58,.64,noise(st*vec2(10.,3.)))*smoothstep(-.69,-.18,y));
    }else if(id==11){
      c=mix(c,vec3(.83,.086,.31),dots(st*vec2(9.,3.8)+ripple*.6,.26));
      vec2 eye=vec2(10.*(u-.89),y);
      c=mix(mix(c,cream,spot(eye,.69)),soot,spot(eye,.5));
    }else if(id==12){
      c=mix(c,scarlet,1.-smoothstep(.035,.1,u));
      c=mix(c,soot,smoothstep(.29,.51,cos(26.*(u-.16)+y*.77)));
    }else if(id==13){
      c=mix(c,vec3(.16,.096,.23),max(max(dash(u-.33,.028),dash(u-.485,.029)),smoothstep(.59,.73,x-.12*y)));
    }else if(id==14){
      c=mix(c,vec3(.19,.094,.07),smoothstep(.54,.66,noise(st*vec2(18.,4.))));
    }else if(id==15){
      c=mix(c,cream,dots(st*vec2(9.,2.65)+ripple*.25,.245));
    }else if(id==16){
      c=mix(c,soot,.56);
    }else if(id==17){
      c=mix(c,soot,max(dash(abs(y)-.35,.13),step(.36,cos(54.*u))*.95*step(abs(y),.47)));
    }else if(id==18){
      c*=1.-.25*smoothstep(.38,.64,sin(52.*u+y*.44));
      c=mix(c,pool,.77*dash(sin(22.*u+2.*y+3.*ripple),.27)*smoothstep(.37,.95,abs(y)));
    }else if(id==19){
      c=mix(c,soot,max(dash(u-.16+.04*y,.034),spot(vec2((x-.51)*3.,y-.07),.346)));
    }else if(id==20){
      c=mix(c,soot,.85*dash(y+.05,.13)*step(-.45,sin(u*39.)));
      c=mix(c,pool,dots(st*vec2(13.,3.)+ripple*.36,.18));
    }else if(id==21){
      c=mix(c,soot,dash(y+.44*x-.14,.24));
    }else if(id==22){
      c=mix(c,cream,max(dash(u-.69+.048*y*y,.022),dash(u-.865-.03*y*y,.011)));
    }else if(id==23){
      c=mix(c,cream,dots(st*vec2(11.,3.)+ripple*.4,.214));
      c=mix(c,scarlet,.84*smoothstep(.76,.98,-y));
    }else if(id==24){
      c=mix(c,vec3(1.,.35,.158),smoothstep(.2,.9,-y)*smoothstep(.0,.62,.65-u));
      c=mix(c,cream,dots(st*vec2(17.,4.)+ripple*.24,.245));
      c=mix(c,soot,dash(y-.025,.062));
    }else if(id==25){
      c=mix(c,soot,smoothstep(.08,.32,cos(27.*u+.7*y)+y*.84+ripple));
    }else if(id==26){
      c=mix(c,soot,smoothstep(.35,.55,cos(26.*(u-.16)-y*.46)));
    }else{
      c=mix(c,vec3(.32,.08,.38),smoothstep(.48,.83,x-.27*y));
      c=mix(c,pool,dots(st*vec2(16.,4.),.39)*.54);
      c=mix(c,cream,.87*smoothstep(.65,.89,y)*step(x,.32));
    }
    return c;
  }
`
