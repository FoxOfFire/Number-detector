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
uniform int debugPrim = 0;
uniform int debugPos = 0;
uniform int debugDir = 0;
uniform int debugVal = 0;
uniform float maxError = 0.5;

const ivec2 texSize = ivec2(50*28,20*28);
const ivec2 cellSize = ivec2(4,7);
const vec2 texelSize = 1.0 / texSize;
const float pi = 3.14159265359;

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
	cond = cond || nz == 0;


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

	int subPos  = int(floor(modUv.y*float(cellSize.y)))%cellSize.y;
	int procMode = int(floor(modUv.x*float(cellSize.x)))%cellSize.x;


	vec3 primitive = vec3(0);
	vec3 bestPrimitive = primitive;
	float hitRate = -1.0;
	float bestHitRate = hitRate;
	int start;
	int end;

	if (procMode < 2){
		start = int(round(float(subPos)  *28.0/float(cellSize.y)));
		end   = int(round(float(subPos+1)*28.0/float(cellSize.y)));
	}
	else if (procMode == 2){
		start = 01;
		end   = 28;
	}
	else{
		int trans = 0;
		int ends = 0;
		int neighX[9] = int[9]( 0, 1, 1, 1, 0,-1,-1,-1, 0);
		int neighY[9] = int[9]( 1, 1, 0,-1,-1,-1, 0, 1, 1);
		for(int i = 0; i < 28; i++){
			for(int j = 0; j < 28; j++){
				if (sampleLocal( vec2(i,j)/28).x <= 0.5){
					continue;
				}

				int tr = 0;
				for(int k = 0; k < 8; k++){
					vec2 modUv1 = vec2(neighX[k  ]+i,neighY[k  ]+j)/28;
					vec2 modUv2 = vec2(neighX[k+1]+i,neighY[k+1]+j)/28;
					bool p1 = sampleLocal(modUv1).x > 0.5;
					bool p2 = sampleLocal(modUv2).x > 0.5;
					if (p1 && !p2){
						tr++;
					}

				}
				if (tr > 2){
					trans++;
				}
				if (tr == 1){
					ends++;
				}
			}
		}
		if(subPos == 0){
			return vec4(vec3(float(trans)/5.0),1);
		}
		else if (subPos == 1){
			return vec4(vec3(float(ends)/10.0),1);
		}
		else{
			return vec4(0);
		}
	}


	for(int i = start; i < end; i++){
		for(int j = 0; j < 28; j++){
			
			if (procMode < 2){
				primitive = genLine(vec2(i,j)/28.0, (procMode == 0));
			}
			else{
				float x = float(j)/28.0;
				float y = float(subPos+2)/float(cellSize.y+4);
				float r = float(i)/float(end);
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
		float posDir;
		float hitTH;

		if (procMode == 0){
			posDir = bestPrimitive.y;
			hitTH = tHitH;

		}else{
			posDir = bestPrimitive.x;
			hitTH = tHitV;
		}

		float theta = abs(bestPrimitive.z/pi-.5);
		float modHit = (bestHitRate-hitTH)/(1.0-hitTH)*4;
		float pos = (posDir-(float(start)/28.0))*float(cellSize.y);
		return vec4(pos,theta,modHit,1);
		
	}
	else{
		float modHit = (bestHitRate-tHitC)/(1.0-tHitC)*4;
		return vec4(bestPrimitive.x,bestPrimitive.z,modHit,1);
	}

}
vec4 guess(){
	vec3 data[cellSize.x][cellSize.y];
	int guess = 0;
	vec2 correct = vec2(0);

	for(int i = 0; i < cellSize.x; i++){
		for(int j = 0; j < cellSize.y; j++){
			float x = (float(i)+0.0625)/float(cellSize.x);
			float y = (float(j)+0.0625)/float(cellSize.y);
			data[i][j] = sampleLocal(vec2(x,y)).xyz;
		}
	}
	float guesses[10] = float[10](0,0,0,0,0,0,0,0,0,0);
	float incorrectness[10] = float[10](0,0,0,0,0,0,0,0,0,0);
	vec3 h[cellSize.y] = vec3[cellSize.y](data[0][0],data[0][1],data[0][2],data[0][3],data[0][4],data[0][5],data[0][6]);
	vec3 v[cellSize.y] = vec3[cellSize.y](data[1][0],data[1][1],data[1][2],data[1][3],data[1][4],data[1][5],data[1][6]);
	vec3 c[cellSize.y] = vec3[cellSize.y](data[2][0],data[2][1],data[2][2],data[2][3],data[2][4],data[2][5],data[2][6]);
	vec3 t[cellSize.y] = vec3[cellSize.y](data[3][0],data[3][1],data[3][2],data[3][3],data[3][4],data[3][5],data[3][6]);
	//0					//     1   2   3   4   5   6   7
	float zero_h[cellSize.y] = float[cellSize.y](1.0,1.0,1.0,0.8,0.5,0.5,0.3);
	float zero_v[cellSize.y] = float[cellSize.y](0.2,0.5,0.5,0.5,0.1,0.0,0.0);
	float zero_c[cellSize.y] = float[cellSize.y](0.3,0.5,0.5,0.6,0.5,0.7,0.0);
	float zero_d[cellSize.y] = float[cellSize.y](0.2,1.0,0.0,0.0,0.0,0.0,0.0);
	float zeros[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](zero_h,zero_v,zero_c,zero_d);
	//1
	float one_h[cellSize.y]  = float[cellSize.y](0.0,0.0,0.0,0.0,0.0,0.0,0.0);
	float one_v[cellSize.y]  = float[cellSize.y](0.0,0.2,0.5,0.5,0.5,0.0,0.0);
	float one_c[cellSize.y]  = float[cellSize.y](0.0,0.0,0.0,0.0,0.1,0.0,0.0);
	float one_d[cellSize.y]  = float[cellSize.y](0.0,0.0,0.0,0.0,0.0,0.0,0.0);
	float ones[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](one_h,one_v,one_c,one_d);
	//2
	float two_h[cellSize.y]  = float[cellSize.y](1.0,1.0,1.0,1.0,0.5,0.8,0.5);
	float two_v[cellSize.y]  = float[cellSize.y](0.0,0.3,0.5,0.5,0.5,0.3,0.0);
	float two_c[cellSize.y]  = float[cellSize.y](0.2,0.6,0.7,0.9,0.4,0.4,0.6);
	float two_d[cellSize.y]  = float[cellSize.y](0.6,1.0,0.0,0.0,0.0,0.0,0.0);
	float twos[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](two_h,two_v,two_c,two_d);
	//3
	float three_h[cellSize.y]= float[cellSize.y](0.7,0.7,0.5,0.5,0.8,0.9,0.5);
	float three_v[cellSize.y]= float[cellSize.y](0.0,0.2,0.5,0.5,0.5,0.3,0.3);
	float three_c[cellSize.y]= float[cellSize.y](0.4,0.5,0.3,0.8,0.9,1.0,1.0);
	float three_d[cellSize.y]= float[cellSize.y](0.5,1.0,0.0,0.0,0.0,0.0,0.0);
	float threes[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](three_h,three_v,three_c,three_d);
	//4
	float four_h[cellSize.y] = float[cellSize.y](0.5,0.8,1.0,1.0,0.9,0.5,0.5);
	float four_v[cellSize.y] = float[cellSize.y](0.0,0.1,0.5,0.5,0.8,0.4,0.0);
	float four_c[cellSize.y] = float[cellSize.y](0.0,0.2,0.1,0.9,0.9,0.4,0.0);
	float four_d[cellSize.y] = float[cellSize.y](0.7,1.0,0.0,0.0,0.0,0.0,0.0);
	float fours[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](four_h,four_v,four_c,four_d);
	//5
	float five_h[cellSize.y] = float[cellSize.y](0.5,0.9,1.0,1.0,1.0,0.9,0.5);
	float five_v[cellSize.y] = float[cellSize.y](0.0,0.0,0.0,0.3,0.3,0.0,0.0);
	float five_c[cellSize.y] = float[cellSize.y](0.5,0.4,0.1,0.7,0.7,0.7,0.2);
	float five_d[cellSize.y] = float[cellSize.y](0.2,1.0,0.0,0.0,0.0,0.0,0.0);
	float fives[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](five_h,five_v,five_c,five_d);
	//6
	float six_h[cellSize.y]  = float[cellSize.y](0.5,1.0,1.0,1.0,0.7,0.4,0.5);
	float six_v[cellSize.y]  = float[cellSize.y](0.5,0.8,0.5,0.5,0.5,0.0,0.0);
	float six_c[cellSize.y]  = float[cellSize.y](0.0,0.6,0.5,1.0,0.7,0.5,0.1);
	float six_d[cellSize.y]  = float[cellSize.y](0.7,1.0,0.0,0.0,0.0,0.0,0.0);
	float sixes[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](six_h,six_v,six_c,six_d);
	//7
	float seven_h[cellSize.y]= float[cellSize.y](0.0,0.0,0.2,1.0,0.8,0.8,0.5);
	float seven_v[cellSize.y]= float[cellSize.y](0.0,0.0,0.5,0.9,0.5,0.0,0.0);
	float seven_c[cellSize.y]= float[cellSize.y](0.0,0.4,0.5,0.1,0.5,0.9,0.0);
	float seven_d[cellSize.y]= float[cellSize.y](0.3,0.0,0.0,0.0,0.0,0.0,0.0);
	float sevens[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](seven_h,seven_v,seven_c,seven_d);
	//8
	float eight_h[cellSize.y]= float[cellSize.y](1.0,0.8,0.8,1.0,0.7,1.0,0.5);
	float eight_v[cellSize.y]= float[cellSize.y](0.5,0.9,1.0,1.0,0.9,0.9,0.4);
	float eight_c[cellSize.y]= float[cellSize.y](0.6,1.0,1.0,1.0,1.0,1.0,0.9);
	float eight_d[cellSize.y]= float[cellSize.y](0.9,1.0,0.0,0.0,0.0,0.0,0.0);
	float eights[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](eight_h,eight_v,eight_c,eight_d);
	//9
	float nine_h[cellSize.y] = float[cellSize.y](0.0,0.5,0.8,1.0,0.8,0.9,0.5);
	float nine_v[cellSize.y] = float[cellSize.y](0.0,0.0,0.5,0.7,0.8,0.2,0.0);
	float nine_c[cellSize.y] = float[cellSize.y](0.0,0.1,0.1,0.9,1.0,1.0,0.0);
	float nine_d[cellSize.y] = float[cellSize.y](0.9,0.0,0.0,0.0,0.0,0.0,0.0);
	float nines[cellSize.x][cellSize.y] = float[cellSize.x][cellSize.y](nine_h,nine_v,nine_c,nine_d);

	float weights[10][cellSize.x][cellSize.y] =float[10][cellSize.x][cellSize.y](
			zeros,ones,twos,threes,fours,fives,sixes,sevens,eights,nines
			);
	for(int i = 0; i < cellSize.x; i++){
		for(int j = 0; j < cellSize.y; j++){ 
			float val = data[i][j][2];
			if (val < .025){
				val = 0;
			}
			else if (val < .4){
				val = 1;
			}
			else {
				val = 2;
			}
			if(i == 3 && j == 1){
				val--;
			}
			val = max(0,min(1,val));

			for(int k = 0; k < cellSize.y; k++){
				float error = pow(abs(val-weights[k][i][j]),.5);
				if (error < maxError){
					guesses[k] += 1 - error;
				}
				else {
					incorrectness[k] += pow(error,2);
				}
			}
		}
	}

	if (debugPrim == 1){
		float val = data[debugDir][debugPos][debugVal];
		if (val < .025){
			val = 0;
		}
		else if (val < .4){
			val = .3;
		}
		else if (val < .6){
			val = .5;
		}
		else if (val < .8){
			val = .7;
		}
		else {
			val = 1;
		}
		return vec4(vec3(val),1);
	}
	else{
		for(int i = 0; i < 10; i++){
			if(guesses[guess] < guesses[i] && incorrectness[guess] > incorrectness[i]){
				guess = i;
			}
		}
		if (abs(floor(10-uv.y*10) - float(guess)) < .05){
			correct = vec2(0,1);
		}else{
			correct = vec2(1,0);
		}
		return vec4(correct,float(guess)/10,1);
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
