#version 450 core

layout(location = 0) out vec4 FragColor;

uniform sampler2D srcImg;

uniform int mode = 0;
uniform float uiOffset = 1.015;
uniform int kernelSize = 3;
uniform float sigma = 1.0;
uniform float tLine = 1.0;
uniform float tCircle = 0.1;
uniform float tHitH = 0.1;
uniform float tHitV = 0.1;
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
	float result = Col/weights;
	if (result > .9){
		result = 1;
	}
	return vec4(vec3(result),1);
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
			vec2 sampleUv = uv + vec2(i,j) * texelSize;
			if (!inBounds(sampleUv)){
				continue;
			}
			float ofcol = texture(srcImg,sampleUv).x;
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

	if(val >= q && val >= r && val > .25){
		return vec4(1);
	}
	else{
		return vec4(0);
	}
	
}
vec4 thin(){
	bool ns[9];
	bool ns2[9];
	bool ns4[9];
	int nz = 0;
	int tr1 = 0;
	int tr2 = 0;
	int tr4 = 0;
	if (texture(srcImg, uv).x < .5){ return vec4(0); }

	{// init neighbours	       p2,p3,p4,p5,p6,p7,p8,p9,p2
		int neighX[9] = int[9]( 0,-1,-1,-1, 0, 1, 1, 1, 0);
		int neighY[9] = int[9]( 1, 1, 0,-1,-1,-1, 0, 1, 1);
		for(int i = 0; i < 9; i++){
			vec2 modUv1 = uv + vec2(neighX[i],neighY[i])*texelSize;
			vec2 modUv2 = uv + vec2(neighX[i],neighY[i]-1)*texelSize;
			vec2 modUv4 = uv + vec2(neighX[i]-1,neighY[i])*texelSize;
			ns[i] = (inBounds(modUv1) && texture(srcImg, modUv1).x > .5);
			ns2[i] = (inBounds(modUv2) && texture(srcImg, modUv2).x > .5);
			ns4[i] = (inBounds(modUv4) && texture(srcImg, modUv4).x > .5);

		}
	}
	for(int i = 0; i < 8; i++){
		if(ns[i]) {
			nz++; 
			if(!ns[i+1]){
				tr1++;
			}
		}
		if(ns2[i] && !ns2[i+1]){
			tr2++;
		}
		if(ns4[i] && !ns4[i+1]){
			tr4++;
		}
	}
	bool cond = (2 <= nz && nz <=6) && tr1 == 1;
	cond = cond && (!(ns[0] && ns[2] && ns[6]) || tr2 != 1);
	cond = cond && (!(ns[0] && ns[2] && ns[4]) || tr4 != 1);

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

	float theta = atan(point.y,point.x) + pi;
	if (theta > pi){
		theta -= pi/2.0;
	}
	else{
		theta += pi/2.0;
	}
	if (theta > pi){
		theta -= pi;
	}


	return vec3(a,theta);

}
float dfLine(vec3 line, vec2 a){
	vec2 p = line.xy-a;
	vec2 theta = vec2(cos(line.z),sin(line.z));

	return abs(p.x*theta.x+p.y*theta.y) ;
}
float dfCircle(vec3 circle, vec2 a){
	vec2 delta = circle.xy-a;
	float dfCenter = delta.x * delta.x + delta.y * delta.y;

	float rPlusW = (circle.z + tCircle/2)*(circle.z + tCircle/2);
	float rMinusW = (circle.z - tCircle/2)*(circle.z - tCircle/2);

	return sign(dfCenter - rPlusW) - sign(dfCenter - rMinusW);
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
	if (procMode == 0 && bestHitRate < tHitH || procMode == 1 && bestHitRate < tHitV){
		return vec4(0);
	}
	if (procMode == 0){
		return vec4(bestPrimitive.y,bestPrimitive.z/pi,bestHitRate,1);
	}
	else if (procMode == 1){
		return vec4(bestPrimitive.x,bestPrimitive.z/pi,bestHitRate,1);
	}
	else{
		return vec4(0);
		return vec4(bestPrimitive.x,bestPrimitive.z,1,1);
	}

}
vec4 guess(){
	vec3 data[3][3];
	float guess = -1.0;
	vec2 correct = vec2(0);

	for(int i = 0; i < 3; i++){
		for(int j = 0; j < 3; j++){
			data[i][j] = sampleLocal(vec2(float(i)+0.0625,float(j)+0.0625)/3.0).xyz;
		}
	}
	vec3 horiz = vec3(data[0][0].z,data[0][1].z,data[0][2].z);
	vec3 verts = vec3(data[1][0].z,data[1][1].z,data[1][2].z);
	vec3 hTh = vec3(data[0][0].y,data[0][1].y,data[0][2].y);
	vec3 vTh = vec3(data[1][0].y,data[1][1].y,data[1][2].y);
	vec3 hPos = vec3(data[0][0].x,data[0][1].x,data[0][2].x);
	vec3 vPos = vec3(data[1][0].x,data[1][1].x,data[1][2].x);
	int hCnt = int(horiz.x+horiz.y+horiz.z);
	int vCnt = int(verts.x+verts.y+verts.z);
	if (hCnt == 0){
		guess = 1;
	}
	if (horiz.x != 1 && (horiz.y == 1 || horiz.z == 1) && verts.y == 1){
		guess = 7;
	}
	if (guess != 1 &&(vTh.x + vTh.y + vTh.z) <t5){
		guess = 5;
	}
	if (guess != 1 && guess != 7 && verts.x == 1 && verts.y == 1){
		guess = 6;
	}
	if (vCnt > 2.5){
		guess = 8;
	}
	if (guess != 1 && guess != 7 && (guess != 8 || guess == 8 && vTh.x*(1.0+t3) < vTh.y ) && vPos.z > t3){
		guess = 3;
	}


	if (dataDebug == 1){
		return vec4(horiz,1);
	}
	else if(dataDebug == 2){
		return vec4(hTh,1);
	}
	else if(dataDebug == 3){
		return vec4(hPos,1);
	}
	else if(dataDebug == 4){
		return vec4(verts,1);
	}
	else if(dataDebug == 5){
		return vec4(vTh,1);
	}
	else if(dataDebug == 6){
		return vec4(vPos,1);
	}
	else if (guess < 0){
		return vec4(0);
	}
	else{
		if (abs(floor(10-uv.y*10) - guess) < .05){
			correct = vec2(0,1);
		}else{
			correct = vec2(1,0);
		}
		return vec4(correct,guess/10.0,1);
	}

}
vec4 avg(){
	int pos = int(floor(uv.y*10.0));
	vec4 avg = vec4(0);
	for(int i = 0; i < 2; i++){
		for(int j = 0; j < 50; j++){
			vec2 nev = vec2(float(j)/50.0,float(pos+i)/20.0);
			avg += texture(srcImg,nev);
		}
	}
	
	return vec4(avg.xyz/100.0,1);
}
vec4 modeSwitcher(){
	if(mode == 0){
		return copy();
	}
	else if(mode == 1){
		return sideBuffer();
	}
	else if (mode == 3){
		return gauss();
	}
	else if (mode == 2){
		return  nonMaxSuppress();
	}
	else if (mode == 4){
		return dataProc();
	}
	else if (mode == 5){
		return guess();
	}
	else if (mode == 6){
		return thin();
	}
	else if (mode == 7){
		return avg();
	}
	else{
		return vec4(1,0,1,1);
	}
}
void main(){
	FragColor = modeSwitcher();

}
