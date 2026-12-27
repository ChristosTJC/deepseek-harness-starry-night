#version 300 es
precision highp float;
in vec2 uv;
out vec4 outputColor;
uniform sampler2D night;
uniform sampler2D growth;
uniform sampler2D velocity;
uniform vec2 tilt;
uniform sampler2D blueSail;
uniform sampler2D goldenRing;
uniform bool roll;
uniform vec2 pin;
uniform vec4 pigment;   // 冷紫比例，亮度，蓝绿，玫瑰
uniform vec4 life;      // 秒、开场参考帧、颜料流动、星光
uniform vec4 light;     // 笔触金边、星云旋动、灯火、星光闪烁
uniform vec4 pointer;   // 指针位置、影响权、玻璃层
uniform vec2 tide;      // 涟漪起点
uniform vec4 mural;
uniform vec4 sailBounds;
uniform vec4 lunarPose; // 近景位移、弧长倍率和显影程度
uniform vec2 surface;
uniform vec2 frameSize;
uniform float pixelScale;
uniform float swell;
uniform float streamClock;
uniform float age;      // 涟漪经过时间
const vec2 size = vec2(1360.,660.);
const vec2 offset = vec2(335.,198.);

float spot(vec2 d,float r){
    return max(0.,1.-dot(d,d)/(r*r));
}
vec2 twist(vec2 delta, float angle) {
    return vec2(-delta.y,delta.x)*angle;
}
vec2 flowAt(vec2 uv){
    return (255.*texture(velocity,uv).rg-128.)/44.;
}
vec4 muralAt(vec2 coord){
    vec4 center=texture(night,coord,roll?-.45:-.28);
    // 高分屏会把画材放大；在最终屏幕采样点保留原笔锋的局部对比，避免描白透明边。
    vec2 texel=1./vec2(textureSize(night,0));
    float ratio=1./(texel.x*mural.z*pixelScale);
    float amount=.46*(1.-smoothstep(.55,1.25,ratio));
    if(center.a<.96||roll)return center;
    vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
    vec4 left=texture(night,coord-dx),right=texture(night,coord+dx);
    vec4 top=texture(night,coord-dy),bottom=texture(night,coord+dy);
    vec4 low=.25*(left+right+top+bottom);
    float interior=smoothstep(.96,.989,low.a);
    vec3 detail=clamp(center.rgb-low.rgb,vec3(-.092),vec3(.092));
    // 在笔触法线上移动侧光。与框沿的纵深不同，平坦的蓝色暗部不增加对比。
    vec3 lum=vec3(.22,.61,.17);
    vec2 slope=vec2(dot(right.rgb-left.rgb,lum),dot(bottom.rgb-top.rgb,lum));
    float lightShift=clamp(dot(slope,vec2(-.10,-.19)+tilt*.29),-.084,.094);
    float satin=smoothstep(.145,.66,center.b);
    center.rgb=clamp(center.rgb+interior*(amount*detail+lightShift*satin),vec3(0.),vec3(center.a));
    return center;
}
vec4 paintAt(vec2 p){
    // 在高清画布上沿测出的风向轻微滑动，不叠印两张画，保留干笔和金线。
    vec2 v=flowAt(p)*life.z;
    vec2 stroke=p*size;
    float breeze=1.38*sin(stroke.x*.015-streamClock*1.82)+.62*sin(stroke.y*.022-streamClock*1.27);
    vec2 coord=(stroke-v*breeze-mural.xy)/mural.zw;
    if(any(lessThan(coord,vec2(0.)))||any(greaterThan(coord,vec2(1.))))return vec4(0.);
    return muralAt(coord);
}
// 沿弧线平移每条截面，保留中段厚度与两尖的金线。
// 与 mount.js 的 lunarBend 保持一致，保证金环与按钮贴合月牙。
vec2 lunarCoord(vec2 point){
    vec2 p=point-lunarPose.xy;
    p.y=330.+(p.y-330.)/lunarPose.z;
    float arc=(p.y-331.)/280.;
    p.x+=arc*arc*(65.+18.*arc*arc);
    return (p-sailBounds.xy)/sailBounds.zw;
}
vec4 enamel(vec2 point){
    vec2 q=lunarCoord(point);
    if(q.x<-.22 || q.x>1.19 || q.y<-.11 || q.y>1.1)return vec4(0.);
    vec4 front=texture(blueSail,q,roll?-.6:-.58);
    // 釉面反射、侧壁和投影分别取样，投影落在星云上，反光只沿刻面移动。
    vec2 edge=vec2(4.2+tilt.x*2.7,5.6+tilt.y*3.1);
    vec2 bevel=edge/sailBounds.zw;
    float shine=1.-textureLod(blueSail,q-bevel*.66,3.6).a;
    float occlusion=1.-textureLod(blueSail,q+bevel,4.).a;
    vec4 base=textureLod(blueSail,lunarCoord(point-.78*edge),.86);
    float side=base.a;
    float shadow=textureLod(blueSail,lunarCoord(point-2.35*edge),5.8).a;
    float arcLight=.5+.5*cos(q.y*10.4-tilt.y*2.7+tilt.x*1.4+.26*life.x);
    float focus=pow(arcLight,5.);
    float foil=smoothstep(.18,.62,front.r);
    vec3 metal=mix(vec3(.25,.56,.98),vec3(1.,.84,.45),foil);
    float lamp=spot(point+offset-pointer.xy,119.)*pointer.z;
    vec3 sheen=metal*(shine*(.28+.44*arcLight+lamp)+(.19*focus+.48*lamp)*pow(front.b,2.));
    front.rgb=front.rgb*(1.-.36*occlusion)+sheen*front.a;
    front.rgb=mix(front.rgb,front.brg*vec3(.68,.47,1.35)+front.rgb*.53,pigment.x*.65);
    front.rgb*=.4+.6*pigment.y;
    vec4 depth=shadow*.71*vec4(.001,.008,.041,1.);
    vec3 edgeLight=vec3(.018,.05,.106)+vec3(.064,.13,.25)*arcLight;
    vec4 wall=vec4(edgeLight*side+base.rgb*.37,side);
    depth=wall+(1.-wall.a)*depth;
    vec4 rail=front+(1.-front.a)*depth;
    if(roll){
        vec2 mark=(point-pin)/102.+.5;
        if(all(greaterThan(mark,vec2(0.)))&&all(lessThan(mark,vec2(1.)))){
            vec4 gold=texture(goldenRing,mark);
            rail=rail*(1.-gold.a)+gold;
        }
        return rail;
    }
    return lunarPose.w*rail;
}
vec2 sampleMural(vec2 p){
    // 画心略远，柏树与上下卷边向前。单独抬高天幕和下沿，树尖与星核不跟着一同拉长。
    float farEdge=1.-smoothstep(1120.,1310.,p.x);
    float lip=smoothstep(118.,266.,abs(p.y-330.)-.72*swell);
    float tree=(1.-smoothstep(38.,135.,abs(p.x-291.)))*smoothstep(82.,239.,p.y);
    float depth=max(lip,tree);
    p-=tilt*mix(vec2(10.,7.),vec2(-9.,-8.),depth)*farEdge;
    float spacing=min(1.12,swell/70.);
    float inset=16.+17.*smoothstep(172.,362.,p.x);
    p.x+=(inset+.124*spacing*(255.-p.x))*(1.-smoothstep(573.,881.,p.x));
    float lift=swell*(.79+.21*smoothstep(166.,331.,p.x))*(1.-.25*smoothstep(1040.,1318.,p.x));
    float above=.31*(1.-smoothstep(53.-lift,141.-.69*lift,p.y))
               +.69*(1.-smoothstep(108.-.69*lift,389.,p.y));
    float below=.14*smoothstep(210.,405.,p.y)+.86*smoothstep(366.,536.+lift,p.y);
    p.y+=lift*(above-below);
    return p;
}
void main(){
    vec2 art=(uv-.5)*frameSize+.5*size;
    vec2 nearPoint=roll?art:(gl_FragCoord.xy/surface-.5)*vec2(1.,-1.)*frameSize+.5*size;
    vec4 rail=nearPoint.x<325.?enamel(nearPoint):vec4(0.);
    art=sampleMural(art);
    vec2 mapUV=art/size;
    vec2 p=art+offset;
    float t=life.x;
    float f=life.y;
    vec2 warp=vec2(0.);
    vec2 gust=p-vec2(809.,440.);
    float eddy=spot(gust,105.);
    warp+=twist(gust,.067*sin(streamClock*.93)*eddy*eddy*light.y);
    vec2 delta=p-tide;
    float d=length(delta);
    float circle=(d-280.*age)/14.;
    if(age>0. && age<1.6)
        warp+=delta/max(1.,d)*sin(circle)*3.6*exp(-circle*circle*.19)*(1.-age/1.6);
    // 只有指针经过时掀开局部油彩，避免天空整体像果冻一样变形。
    vec2 local=p-pointer.xy;
    float pressure=spot(local,118.)*pointer.z;
    warp+=local*pressure*.018;
    vec2 q=mapUV+warp/size;
    vec4 c=paintAt(q);
    vec4 shadow=vec4(0.);
    if(life.y>251. && c.a<.999){
        vec2 pos=(q*size-mural.xy-vec2(3.,13.)-tilt*8.)/mural.zw;
        if(all(greaterThan(pos,vec2(-.025)))&&all(lessThan(pos,vec2(1.025)))){
            float penumbra=textureLod(night,pos,5.35).a;
            shadow=vec4(.001,.006,.027,1.)*(penumbra*.69*smoothstep(251.,281.,life.y));
        }
    }
    if(c.a<.002){outputColor=rail+(1.-rail.a)*shadow;return;}
    if(f<283.){
        vec3 timing=170.+texture(growth,mapUV).rgb*127.5;
        float coverage=.5*smoothstep(timing.r-1.,timing.g+.25,f)+.5*smoothstep(timing.g-.25,timing.b+1.,f);
        c*=coverage;
        c.rgb+=vec3(.10,.18,.23)*c.a*(1.-coverage);
    }
    vec3 color=c.rgb/max(.0001,c.a);
    float metal=smoothstep(.045,.31,color.r-color.b+.06)*smoothstep(.38,.84,color.g);
    color = mix(color,color.bgr*vec3(.34,1.6,1.8),pigment.z*(1.-metal));
    color = mix(color,vec3(color.b*.93,color.g*.8,color.r*.8+color.b*.5),pigment.w*(1.-metal));
    float nearSun = max(spot(p-vec2(749,550),72.),spot(p-vec2(687,376),65.));
    nearSun=max(nearSun,spot(p-vec2(924,377),68.));
    float pulse=.5+.5*sin(2.6*t+p.x*.053);
    color+=vec3(.078,.057,.022)*nearSun*nearSun*life.w*(.35+.65*pulse*light.w);
    color+=metal*vec3(.14,.12,.078)*light.x*(.4+.6*sin(t*1.55-p.x*.019));
    color*=1.-(1.-life.w)*metal*.61*(1.-smoothstep(575.,625.,p.y));
    color*=1.-(1.-light.z)*metal*.86*smoothstep(596.,625.,p.y)*(1.-smoothstep(655.,673.,p.y));
    color+=pressure*vec3(.092,.084,.051);
    // 玻璃仅出现在工具区，暗色颜料保持蓝色，月牙及轮廓不被压暗。
    float veil=smoothstep(781.,906.,p.x)*(1.-smoothstep(1450.,1550.,p.x));
    veil*=smoothstep(387.,435.,p.y)*(1.-smoothstep(683.,741.,p.y))*pointer.w;
    color=mix(color,vec3(.019,.034,.102),.24*veil);
    vec3 dim=vec3(.24,.28,.32);
    color=mix(color*dim+metal*vec3(.18,.06,0.),color,pigment.y);
    vec3 lilac=vec3(.54*color.r+.46*color.b,color.g*.93+.10*color.b,1.04*color.b+.06*color.g);
    color=mix(color,lilac,pigment.x*(1.-metal)*.93);
    float glint=pow(max(0.,sin((art.x-1.8*art.y)*.041+.91*t+tilt.x*3.5)),12.);
    color+=vec3(.079,.059,.034)*glint*metal;
    // 月牙内的星核和暗部保持干净，避免满画面泛光。
    color*=1.-.14*smoothstep(1150.,1225.,art.x)*(1.-smoothstep(1258.,1320.,art.x));
    // 避开树干。压光从阅读区边缘向内渐变，绝不把暗色矩形盖在画上。
    float ink=smoothstep(297.,367.,p.x-offset.x)*(1.-smoothstep(1110.,1238.,p.x-offset.x));
    ink*=smoothstep(49.,106.,p.y-offset.y)*(1.-smoothstep(481.,553.,p.y-offset.y));
    float user=smoothstep(.35,.98,pointer.w);
    float center=smoothstep(322.,472.,p.x-offset.x)*(1.-smoothstep(995.,1200.,p.x-offset.x));
    color=mix(color,vec3(.026,.055,.14),ink*(user*.891+(1.-user)*center*pointer.w*.22));
    vec4 plate=vec4(clamp(color,0.,1.)*c.a,c.a)+(1.-c.a)*shadow;
    outputColor=rail+(1.-rail.a)*plate;
}
