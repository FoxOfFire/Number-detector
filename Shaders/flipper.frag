#version 450 core

layout(location = 0) out vec4 FragColor;

uniform sampler2D srcImg;

uniform int mode = 0;
uniform float uiOffset = 1.015;
uniform int kernelSize = 3;
uniform float sigma = 1.0;
uniform float tAccept = .25;
uniform int iterNo = 0;
uniform float tLine = 1.0;
uniform float tCircle = 0.1;
uniform float tHitH = 0.1;
uniform float tHitV = 0.1;
uniform float tHitC = 0.1;
uniform float t5 = 0.1;
uniform float t3 = 0.5;
uniform int dataDebug = 0;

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
		return vec4(vec3(.2),1);
	}
	else{
		return texture(srcImg, neuv);
	}
}
vec4 threshold(){
	vec4 data = texture(srcImg, uv);
	if (data.x > tAccept){
		return vec4(1);
	}
	else{
		return vec4(0);
	}

	
}
vec4 dilate(){

	return vec4(0);
}
vec4 erode(){
	return vec4(0);
}
vec4 thin(bool phaseA){
	bool ns[9];
	int nz = 0;
	int tr = 0;
	if (texture(srcImg, uv).x < .5){ return vec4(0); }

	// p9 p2 p3
	// p8 p1 p4
	// p7 p6 p5

	// init neighbours     p2,p3,p4,p5,p6,p7,p8,p9,p2
	int neighX[9] = int[9]( 0, 1, 1, 1, 0,-1,-1,-1, 0);
	int neighY[9] = int[9]( 1, 1, 0,-1,-1,-1, 0, 1, 1);
	for(int i = 0; i < 9; i++){
		vec2 modUv = uv + vec2(neighX[i],neighY[i])*texelSize;
		ns[i] = ((texture(srcImg, modUv).x > .0) && inBounds(modUv));

	}
	
	for(int i = 0; i < 8; i++){
		if(ns[i]) {
			nz++; 
		}
		else if(ns[i+1]){
			tr++;
		}
	}
	bool cond = (2 <= nz && nz <=6) && tr == 1;
	if (phaseA){
		cond = cond && (!ns[0] || !ns[2] || !ns[4]);
		cond = cond && (!ns[2] || !ns[4] || !ns[6]);
	}
	else{
		cond = cond && (!ns[0] || !ns[2] || !ns[6]);
		cond = cond && (!ns[0] || !ns[4] || !ns[6]);
	}


	if (cond){
		return vec4(0);
	}
	else{
		return vec4(1);
	}
}


vec4 sampleLocal( vec2 uvIn){
	ivec2 pos = getPos();
	vec2 resUv = vec2(float(pos.x) + uvIn.x,float(pos.y) + uvIn.y);
	resUv = vec2(resUv.x / 50.0,resUv.y/20.0);
	return texture(srcImg,resUv);
}
vec3 genLine(vec2 nuv, bool horizontal){
	float lst = 27.0/28.0;
	vec2 a;
	vec2 point;
	if (horizontal){
		a = vec2(0,nuv.x);
		point = vec2(lst,nuv.y-nuv.x);
	}
	else{
		a = vec2(nuv.x,0);
		point = vec2(nuv.y-nuv.x,lst);
	}

	float theta = atan(point.y,point.x)+pi/2.0;
	return vec3(a,theta);

}
float dfLine(vec3 line, vec2 a){
	vec2 p = line.xy-a;
	vec2 theta = vec2(cos(line.z),sin(line.z));

	return abs(p.x*theta.x+p.y*theta.y) ;
}
float dfCircle(vec3 circle, vec2 a){
	float d = length(circle.xy-a);
	float r = circle.z;
	float w = tCircle/2;
	return abs(d-r) - w;
}

float primHitRate(vec3 prim, int mode){
	int hit = 0;
	int miss = 0;
	for(int i = 0; i < 28; i++){
		for(int j = 0; j < 28; j++){
			vec2 p = vec2(i,j)/28.0;
			if (mode == 0 && dfLine(prim,p) > tLine/28.0){
					continue;
			}
			else if (mode == 1 && !(dfCircle(prim,p) <= 0)){
				continue;
			}
		
			vec4 col = sampleLocal(p);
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
	vec2 modUv = vec2(uv.x*50.0,uv.y*20.0);

	int subPos  = int(floor(modUv.y*3.0))%3;
	int procMode = int(floor(modUv.x*3.0))%3;


	vec3 primitive = vec3(0);
	vec3 bestPrimitive = primitive;
	float hitRate = -1.0;
	float bestHitRate = hitRate;
	int start;
	int end;

	if (procMode < 2){
		start = int(round(float(subPos)  *28.0/3.0));
		end   = int(round(float(subPos+1)*28.0/3.0));
	}
	else{
		start = 05;
		end   = 28;
	}


	for(int i = start; i < end; i++){
		for(int j = 0; j < 28; j++){
			
			if (procMode < 2){
				primitive = genLine(vec2(i,j)/28.0, (procMode == 0));
			}
			else{
				float x = float(j)/28.0;
				float y = float(subPos+2)/6.0;
				float r = float(i*2)/float(end*3);
				primitive = vec3(x,y,r);
			}
			hitRate = primHitRate(primitive, procMode / 2);
			if(hitRate > bestHitRate){
				bestPrimitive = primitive;
				bestHitRate = hitRate;
			}
		}
	}
	if (procMode == 0 && bestHitRate < tHitH || procMode == 1 && bestHitRate < tHitV || procMode == 2 && bestHitRate < tHitC){
		return vec4(0);
	}
	if (procMode < 2){
		float theta = abs(bestPrimitive.z/pi-.5);
		bestPrimitive.z = theta;
	}
	if (procMode == 0){
		return vec4(bestPrimitive.y,bestPrimitive.z,bestHitRate,1);
	}
	else if (procMode == 1){
		return vec4(bestPrimitive.x,bestPrimitive.z,bestHitRate,1);
	}
	else{
		return vec4(bestPrimitive.x,bestPrimitive.z,bestHitRate,1);
	}

}
vec4 guess(){
	vec3 data[3][3];
	float guess = -1.0;
	vec2 correct = vec2(0);

	int trans = 0;
	int neighX[9] = int[9]( 0, 1, 1, 1, 0,-1,-1,-1, 0);
	int neighY[9] = int[9]( 1, 1, 0,-1,-1,-1, 0, 1, 1);
	for(int i = 0; i < 28; i++){
		for(int j = 0; j < 28; j++){
			int tr = 0;
			for(int i = 0; i < 8; i++){
				vec2 modUv  = uv + vec2(neighX[i  ],neighY[i  ])*texelSize;
				vec2 modUv2 = uv + vec2(neighX[i+1],neighY[i+1])*texelSize;
				bool p1 = ((texture(srcImg, modUv ).x > .0) && inBounds(modUv));
				bool p2 = ((texture(srcImg, modUv2).x > .0) && inBounds(modUv));
				if (p1 && !p2){
					tr++;
				}

			}
			if (tr > 1){
				trans++;
			}
		}
	}
	for(int i = 0; i < 3; i++){
		for(int j = 0; j < 3; j++){
			data[i][j] = sampleLocal(vec2(float(i)+0.0625,float(j)+0.0625)/3.0).xyz;
		}
	}
	vec3 h[3] = vec3[3](data[0][0],data[0][1],data[0][2]);
	vec3 v[3] = vec3[3](data[1][0],data[1][1],data[1][2]);
	vec3 c[3] = vec3[3](data[2][0],data[2][1],data[2][2]);

	
	if (dataDebug == 0){
		if (guess < 0){
			return vec4(0);
		}
		else if (abs(floor(10-uv.y*10) - guess) < .05){
			correct = vec2(0,1);
		}else{
			correct = vec2(1,0);
		}
		return vec4(correct,guess/10.0,1);
	}
	else{
		return vec4(vec3(data[(dataDebug-1)/9][((dataDebug-1)/3)%3][(dataDebug-1)%3]),1);
	}

}

vec4 modeSwitcher(){
	if(mode == 0){
		return copy();
	}
	else if(mode == 1){
		return sideBuffer();
	}
	else if (mode == 2){
		return  threshold();
	}
	else if (mode == 3){
		dilate();
	}
	else if (mode == 4){
		erode();
	}
	else if (mode == 5){
		return thin((iterNo % 2) == 0);
	}
	else if (mode == 6){
		return dataProc();
	}
	else if (mode == 7){
		return guess();
	}
	else{
		return vec4(1,0,1,1);
	}
}
void main(){
	FragColor = modeSwitcher();

}
