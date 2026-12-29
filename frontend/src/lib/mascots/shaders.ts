export const VERTEX = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec3 b;
uniform mat4 uPart; uniform vec4 uView; uniform vec4 uSway; uniform vec3 uPivot;
out vec3 vN,vP,vL,vM; out float vAo;
void main(){
  vec3 p=a.xyz*3.; vL=p; vM=b; vAo=a.w; vec3 q=p;
  float up=max(0.,p.z-uPivot.z), down=max(0.,uPivot.z-p.z);
  q.x+=uSway.x*up*up; q.z-=abs(uSway.x)*up*up*.12;
  q.xy*=1.+uSway.y*down*sin(uSway.z+p.z*3.4+atan(p.y,p.x)*2.)*.34;
  vec4 w=uPart*vec4(q,1.); vP=w.xyz; vN=mat3(uPart)*b;
  float c=.997,s=.076; vec3 e=vec3(w.x-uView.x,w.y,w.z-uView.y); vec3 v=vec3(e.x,e.z*c+e.y*s,e.y*c-e.z*s);
  float d=1.+v.z*.085; gl_Position=vec4(v.x*uView.z,v.y*uView.z,(v.z*.2)*d,d);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vN,vP,vL,vM; in float vAo; out vec4 o;
uniform vec3 uTop,uLow,uGlow; uniform vec2 uSpan; uniform float uShine;
uniform int uFace; uniform vec4 uSeat; uniform vec4 uAim; uniform vec4 uScreenA; uniform vec2 uScreenB;
uniform vec4 uEye; uniform vec4 uMore; uniform vec2 uMouth;
float box(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float oval(vec2 p,vec2 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float bow(vec2 p,float R,float w){return (p.y>0.?abs(length(p)-R):min(length(p-vec2(R,0.)),length(p+vec2(R,0.))))-w;}
vec2 spin(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
float eye(vec2 p,float side,float k){
  float open=uEye.x*(side>0.?1.-uMore.y:1.), arc=uEye.y, r=.083*k*uEye.z;
  vec2 q=spin(p,-.11*(1.-abs(arc))+side*uEye.w);
  float tall=max((.125*k*uEye.z+r)*open,.026*k); float wide=r*(1.+.35*(1.-clamp(open,0.,1.)));
  float pill=box(q,vec2(wide,tall),min(wide,tall));
  float s=arc<0.?-1.:1.; vec2 z=vec2(q.x,q.y*s*(arc<0.?1.35:1.)+.045*k); float bend=bow(z,.106*k,.041*k);
  return mix(pill,bend,smoothstep(0.,1.,abs(arc)));
}
void main(){
  vec3 n=normalize(vN), v=normalize(vec3(-vP.x*.09,-1.,.10)), l=normalize(vec3(-.42,-.62,.72));
  float t=smoothstep(0.,1.,(vL.z-uSpan.x)/(uSpan.y-uSpan.x)+dot(n,l)*.16-.06); vec3 base=mix(uLow,uTop,t);
  float wrap=clamp(dot(n,l)*.5+.5,0.,1.), sky=n.z*.5+.5, ao=mix(.42,1.,pow(clamp(vAo,0.,1.),1.15));
  vec3 lit=base*(.76+.29*wrap+.06*sky);
  lit=mix(lit*(lit*.55+.22),lit,ao);
  float edge=pow(1.-clamp(dot(n,v),0.,1.),2.7)*(.25+.75*smoothstep(-.5,.9,n.z));
  lit=mix(lit,mix(uTop,vec3(1.),.42),edge*.55*ao);
  float side=pow(1.-clamp(dot(n,v),0.,1.),1.7)*smoothstep(-.15,.75,abs(n.x)+n.z*.35); lit+=uTop*uTop*side*.34*ao;
  lit+=uLow*pow(clamp(-n.z,0.,1.),1.6)*.20;
  float gloss=pow(clamp(dot(n,normalize(l+v)),0.,1.),mix(22.,70.,uShine)); lit+=gloss*mix(.075,.42,uShine)*ao;
  if(uFace>0){
    vec2 f=vL.xy-uAim.yz; float s=sin(uAim.x),c=cos(uAim.x); vec2 uv=vec2(f.x*c+f.y*s,vL.z); float w=-f.x*s+f.y*c;
    float front=step(w,uAim.w);
    vec3 ink=vec3(.035,.026,.04)+gloss*.10+edge*.05; vec3 mark=ink; float inside=1.; float k=uSeat.w;
    if(uFace>1){
      vec2 q=uv-uScreenA.xy; float d=uScreenB.x>0.?box(q,uScreenA.zw,uScreenB.x):oval(q,uScreenA.zw);
      inside=1.-smoothstep(-fwidth(d),fwidth(d)*.4,d); 
      vec3 glass=vec3(.028,.022,.034)+.05*smoothstep(.1,.5,q.y+q.x*-.35)+edge*.05; lit=mix(lit,glass,inside*front); mark=uGlow;
    }
    float d; vec2 g=uMore.zw;
    if(uFace==3){
      vec2 q=uv-uSeat.xy-g*.8; float open=max(uEye.x,.09); float ring=oval(vec2(q.x,q.y),vec2(.215,.215*open)*uEye.z); float hole=length(q-g*.55)-.088*uEye.z;
      float eyeball=max(ring,-hole); float s=uEye.y<0.?-1.:1.; float bend=bow(vec2(q.x,q.y*s*(s<0.?1.35:1.)+.07),.175,.052);
      d=mix(eyeball,bend,smoothstep(0.,1.,abs(uEye.y)));
    } else {
      vec2 q=uv-uSeat.xy-g; float far=1.-g.x*.35, near=1.+g.x*.35;
      d=min(eye(q+vec2(uSeat.z,0.),-1.,k*near),eye(q-vec2(uSeat.z,-.02*uEye.y*k),1.,k*far));
      float m=abs(uMouth.x);
      if(uMouth.y>.02){ float h=.022+.085*uMouth.y; d=min(d,box(q+vec2(0.,.27*k),vec2(.075-.018*uMouth.y,h)*k,min(.05,h)*k)); }
      else if(m>.05){ float sg=sign(uMouth.x); float drop=mix(.27,.125,clamp(uEye.y,0.,1.)); vec2 z=q+vec2(0.,drop*k); z.y*=-sg; if(sg<0.) z.y*=1.5; d=min(d,bow(z,.066*k,.036*k*m)); }
    }
    float a=fwidth(d); lit=mix(lit,mark,(1.-smoothstep(-a*.6,a*.6,d))*front*inside);
  }
  o=vec4(clamp(lit,0.,1.),1.);
}`;
