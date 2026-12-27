#version 300 es
precision highp float;
out vec2 uv;
uniform bool roll;
uniform vec2 frameSize;
uniform mat3 camera;
uniform vec2 curve[7];

void main(){
    if(!roll){
        // 在物理像素网格上一次透视取样，不再让合成器二次缩放油彩。
        int vertex=gl_VertexID;
        uv=vec2(vertex==1||vertex==4||vertex==5, vertex==2||vertex==3||vertex==5);
        vec3 screen=camera*vec3((uv-.5)*frameSize,1.);
        gl_Position=vec4(screen.xy/(frameSize*vec2(.5,-.5)),0.,screen.z);
        return;
    }
    // 80 × 24 个网格。先作相机投影，再压弯纸面；月牙与远端不是同一倾角。
    int quad=gl_VertexID/6;
    int i=gl_VertexID%6;
    vec2 corner=vec2(i==1||i==4||i==5, i==2||i==3||i==5);
    uv=(vec2(quad%80,quad/80)+corner)/vec2(80.,24.);
    vec2 px=(uv-.5)*frameSize;
    float u=(px.x+358.)/966., v=px.y/260.;
    vec2 bend=curve[0]+u*(curve[1]+u*(curve[2]+u*curve[3]));
    bend+=v*(curve[4]+u*(curve[5]+u*curve[6]));
    vec3 projected=camera*vec3(px,1.);
    vec2 screen=(projected.xy/projected.z+bend)/(frameSize*vec2(.5,-.5));
    gl_Position=vec4(screen,0.,1.);
}
