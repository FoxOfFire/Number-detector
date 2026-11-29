#version 450 core

layout(location = 0) out vec4 FragColor;

uniform sampler2D srcImg;

uniform int mode = 0;
uniform float uiOffset = 1.015;
uniform int kernelSize = 3;
uniform float sigma = 1.0;
uniform int last_hyst = 10;
uniform float t_lower = .3;
uniform float t_upper = .6;
uniform float t_line = 1.0;

ivec2 texSize = ivec2(50*28,20*28);
vec2 texelSize = 1.0 / texSize;
float pi = 3.14159265359;

in vec2 uv;

ivec2 getPos(){
	return ivec2(floor(uv.x*50.0),floor(uv.y*20.0));
}
vec4 uvBounds(){
	ivec2 pos = getPos();
	vec2 u  = vec2(pos.x,pos.x+(27.5/28.0))/50.0;
	vec2 v  = vec2(pos.y,pos.y+(27.5/28.0))/20.0;

	return vec4(u,v);
}
bool inBounds(vec2 uv){
	float x = uv.x;
	float y = uv.y;

	vec4 uvBnd = uvBounds();
	bool u = x >= uvBnd.x && x <= uvBnd.y;
	bool v = y >= uvBnd.z && y <= uvBnd.w;
	return u && v;
}
vec4 copy(){
	return texture(srcImg, uv);
}
vec4 sideBuffer(){
	vec2 off = vec2(uiOffset-1) * vec2(2.0/5.0,1);
	vec2 neuv = uv*(1+off)-(off)/2;

	if (neuv.x < 0 || neuv.y < 0 || neuv.x >= 1 || neuv.y >= 1){
		return vec4(0,0,0,1);
	}
	else{
		return texture(srcImg, neuv);
	}
}
vec4 gauss(){
	float sigsqr = 1.0/(2.0*pow(sigma,2.0));
	float normal = 1.0/(2.0*pi*pow(sigma,2.0));
	vec2 texelSize = 1.0 / vec2(texSize);

	float Col = 0.0;
	float weights = 0.0;
	for(int i = -kernelSize; i <= kernelSize; i++){
		for(int j = -kernelSize; j <= kernelSize; j++){
			vec2 sampUv = uv + vec2(i,j)* texelSize;
			if (!inBounds(sampUv)){
				continue;
			}
			float ofcol = texture(srcImg, sampUv).x;
			float w = exp(-((i*i+j*j)*sigsqr)*normal);
			Col += ofcol * w;
			weights += w;
			
		}
	}
	return vec4(vec3(Col/weights),1);
}

vec4 nonMaxSuppress(){
	mat3 x;
	x[0] = vec3(-1,0,1);
	x[1] = vec3(-2,0,2);
	x[2] = vec3(-1,0,1);

	mat3 y;
	y[0] = vec3( 1, 2, 1);
	y[1] = vec3( 0, 0, 0);
	y[2] = vec3(-1,-2,-1);

	float resx = 0.0;
	float resy = 0.0;
	
	for(int i = -1; i <= 1; i++){
		for(int j = -1; j <= 1; j++){
			float ofcol = texture(srcImg, uv + vec2(i,j) * texelSize).x;
			resx = resx + ofcol * x[i+1][j+1];
			resy = resy + ofcol * y[i+1][j+1];
			
		}
	}
	float epsilon = 0.0001;
	if (resx < epsilon){
		resx = sign(resy)*epsilon;
	}
	float angle = atan(resy,resx);
	float val = texture(srcImg, uv).x;

	if (angle < 0) {
		angle += pi;
	}
	angle *= 180 / pi;
	float q = 1.0;
	float r = 1.0;
	if ( 157.5 <= angle || angle < 22.5){
		q = texture(srcImg, uv + vec2(0,+1)*texelSize).x;
		r = texture(srcImg, uv + vec2(0,-1)*texelSize).x;
	}
	else if ( 22.5 <= angle && angle < 67.5){
		q = texture(srcImg, uv + vec2(-1,+1)*texelSize).x;
		r = texture(srcImg, uv + vec2(+1,-1)*texelSize).x;
	}
	else if ( 67.5 <= angle && angle < 112.5){
		q = texture(srcImg, uv + vec2(+1,0)*texelSize).x;
		r = texture(srcImg, uv + vec2(-1,0)*texelSize).x;
	}
	else if ( 112.5 <= angle && angle < 157.5){
		q = texture(srcImg, uv + vec2(-1,-1)*texelSize).x;
		r = texture(srcImg, uv + vec2(+1,+1)*texelSize).x;
	}

	if(val > q && val > r){
		return vec4(vec3(val),0);
	}
	else{
		return vec4(0,0,0,1);
	}
	
}

vec4 threshold(){
	float val = texture(srcImg, uv).x;
	float strong = 0;
	float weak = 0;
	if (val >= t_lower){
		weak = 1;
	}
	if (val >= t_upper){
		strong = 1;
	}
	return vec4(val,weak,strong,1);

}

vec4 hysteresis(){
	vec4 col = texture(srcImg, uv);
	if ( last_hyst <= 0){
		return vec4(vec3(col.z),1);
	}else if (col.y < 1 || col.z > 0){
		return col;
	}
	vec2 texelSize = 1.0 / vec2(texSize);
	for(int i = -1; i <= 1; i++){
		for(int j = -1; j <= 1; j++){
			if  (texture(srcImg, uv + vec2(i,j) * texelSize).z > 0){
				return vec4(col.xy,1,1);
			}
		}
	}
	return col;
}
vec4 sampleLocal(ivec2 pos, vec2 uvIn){
	vec2 posOffset = vec2(float(pos.x)/50.0,float(pos.y)/20);
	vec2 modUv = vec2(uvIn.x/50,uvIn.y/20);
	vec2 resUv = (posOffset + modUv);
	return texture(srcImg,resUv);
}
vec3 genLine(vec2 a, vec2 b){
	vec2 point = b-a;
	float theta = atan(point.y,point.x);
	return vec3(a,theta);

}
float dfLine(vec3 line, vec2 a){
	vec2 p = line.xy-a;
	float theta = line.z;
	if(theta < 0){
		theta += pi;
	}

	return abs(p.x*cos(theta)+p.y*sin(theta)) ;
}
float lineHitRate(vec3 line, ivec2 pos){
	int hit = 0;
	int miss = 0;
	for(int i = 0; i < 28; i++){
		for(int j = 0; j < 28; j++){
			vec2 p = vec2(i,j)/28.0;
			if (dfLine(line,p) < t_line){
				continue;
			}
			vec4 col = sampleLocal(pos,p);
			if(col.x < .5){
				miss++;
			}
			else{
				hit++;
			}
		}
	}
	return float(hit)/float(hit+miss);
}
vec4 dataProc(){
	vec2 modUv   = vec2(uv.x*50.0*28.0,uv.y*20.0*28.0);
	ivec2 pos     = ivec2(floor(modUv.x/3.0),floor(modUv.y/3.0));

	int subPos  = int(floor(modUv.y))%3;
	int procMode = int(floor(modUv.x))%3;


	vec2 a = vec2(0);
	vec2 b = vec2(0);
	float r = 0;

	vec3 primitive = vec3(0);
	vec3 bestPrimitive = primitive;

	float hitRate = -1.0;
	float bestHitRate = hitRate;

	int start;
	int end;
	if (procMode < 2){
		end   = int(round(float(subPos+1)*28.0/3.0));
		start = int(round(float(subPos)  *28.0/3.0));
	}
	else{
		start = 05;
		end   = 28;
	}


	for(int i = start; i < end; i++){
		for(int j = 0; j < 28; j++){
			if(procMode == 0){
				a = vec2(0,float(i)/28.0);
				b = vec2(27.5/28.0,float(j)/28.0);
			}
			else if(procMode == 1){
				a = vec2(float(i)/28.0,0);
				b = vec2(float(j)/28.0,27.5/28.0);
			}
			else{
				a = vec2(float(j)/28.0,float(subPos + 1)/4.0);
				r = float(i*2)/float(end*3);
			}
			if (procMode < 2){
				primitive = genLine(a,b);
				hitRate = lineHitRate(primitive,pos);
			}
			else{
			}
			if(hitRate > bestHitRate){
				bestPrimitive = primitive;
				bestHitRate = hitRate;
			}
		}
	}
	if (procMode < 2){
		return vec4(bestPrimitive.y,bestPrimitive.z/pi,bestHitRate,1);
	}
	return vec4(0,0,0,1);

}

vec4 modeSwitcher(){
	if(mode == 0){
		return copy();
	}
	else if(mode == 1){
		return sideBuffer();
	}
	else if (mode == 2){
		return  nonMaxSuppress();
	}
	else if (mode == 3){
		return  threshold();
	}
	else if (mode == 4){
		return  hysteresis();
	}
	else if (mode == 5){
		return gauss();
	}
	else if (mode == 6){
		return dataProc();
	}
	else{
		return vec4(1,0,1,1);
	}
}
void main(){
	FragColor = modeSwitcher();

}
