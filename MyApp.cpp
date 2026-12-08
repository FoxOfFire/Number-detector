#include "MyApp.h"

#include "GLMeshShaderUtils.h"
#include "SDL_GLDebugMessageCallback.h"
#include "ObjParser.h"
#include "ProgramBuilder.h"

#include <array>
#include <glm/ext/vector_int2.hpp>
#include <glm/gtc/type_ptr.hpp>
#include <imgui.h>

#include <cmath>
#include <regex>
#include <sstream>
#include <stdexcept>
#include <vector>

CMyApp::CMyApp() 
{

	if(!GLEW_NV_mesh_shader)
		SDL_LogError(SDL_LOG_CATEGORY_ERROR, "[GL NV] This hardware does not support mesh shaders.");
	else
		SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] This hardware supports mesh shaders.");

	GLint max_draw_mesh_tasks_count;
	glGetIntegerv(GL_MAX_DRAW_MESH_TASKS_COUNT_NV, &max_draw_mesh_tasks_count);
	SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] GL_MAX_DRAW_MESH_TASKS_COUNT_NV = %i (at least: 65,535)", max_draw_mesh_tasks_count);
	glm::ivec3 max_mesh_work_group_size;
	glGetIntegeri_v(GL_MAX_MESH_WORK_GROUP_SIZE_NV, 0, &max_mesh_work_group_size.x);
	glGetIntegeri_v(GL_MAX_MESH_WORK_GROUP_SIZE_NV, 1, &max_mesh_work_group_size.y);
	glGetIntegeri_v(GL_MAX_MESH_WORK_GROUP_SIZE_NV, 2, &max_mesh_work_group_size.z);
	SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] GL_MAX_MESH_WORK_GROUP_SIZE_NV = %i x %i x %i", max_mesh_work_group_size.x, max_mesh_work_group_size.y, max_mesh_work_group_size.z);
	glm::ivec3 max_task_work_group_size;
	glGetIntegeri_v(GL_MAX_TASK_WORK_GROUP_SIZE_NV, 0, &max_task_work_group_size.x);
	glGetIntegeri_v(GL_MAX_TASK_WORK_GROUP_SIZE_NV, 1, &max_task_work_group_size.y);
	glGetIntegeri_v(GL_MAX_TASK_WORK_GROUP_SIZE_NV, 2, &max_task_work_group_size.z);
	SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] GL_MAX_TASK_WORK_GROUP_SIZE_NV = %i x %i x %i", max_task_work_group_size.x, max_task_work_group_size.y, max_task_work_group_size.z);
	GLint max_mesh_output_vertices;
	glGetIntegerv(GL_MAX_MESH_OUTPUT_VERTICES_NV, &max_mesh_output_vertices);
	SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] GL_MAX_MESH_OUTPUT_VERTICES_NV = %i", max_mesh_output_vertices);
	GLint max_mesh_output_primitives;
	glGetIntegerv(GL_MAX_MESH_OUTPUT_PRIMITIVES_NV, &max_mesh_output_primitives);
	SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] GL_MAX_MESH_OUTPUT_PRIMITIVES_NV = %i", max_mesh_output_primitives);
	GLint max_task_output;
	glGetIntegerv(GL_MAX_TASK_OUTPUT_COUNT_NV, &max_task_output);
	SDL_LogMessage(SDL_LOG_CATEGORY_APPLICATION, SDL_LOG_PRIORITY_INFO, "[GL NV] GL_MAX_TASK_OUTPUT_COUNT_NV = %i", max_task_output);
}

CMyApp::~CMyApp()
{
}

void CMyApp::SetupDebugCallback()
{
	// engedélyezzük és állítsuk be a debug callback függvényt ha debug context-ben vagyunk
	GLint context_flags;
	glGetIntegerv(GL_CONTEXT_FLAGS, &context_flags);
	if (context_flags & GL_CONTEXT_FLAG_DEBUG_BIT) {
		glEnable(GL_DEBUG_OUTPUT);
		glEnable(GL_DEBUG_OUTPUT_SYNCHRONOUS);
		glDebugMessageControl(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_NOTIFICATION, 0, nullptr, GL_FALSE);
		glDebugMessageControl(GL_DONT_CARE, GL_DEBUG_TYPE_DEPRECATED_BEHAVIOR, GL_DONT_CARE, 0, nullptr, GL_FALSE);
		glDebugMessageControl(GL_DONT_CARE, GL_DEBUG_TYPE_PERFORMANCE, GL_DONT_CARE, 0, nullptr, GL_FALSE);
		glDebugMessageCallback(SDL_GLDebugMessageCallback, nullptr);
	}
}

void CMyApp::InitShaders()
{
	InitFlipperShaders();
}

void CMyApp::CleanShaders()
{
	CleanFlipperShaders();
}
void CMyApp::InitFlipperShaders(){
	m_flipperProgram = glCreateProgram();
	ProgramBuilder{m_flipperProgram}
		.ShaderStage(GL_VERTEX_SHADER, "Shaders/flipper.vert")
		.ShaderStage(GL_FRAGMENT_SHADER, "Shaders/flipper.frag")
		.Link();
}
void CMyApp::CleanFlipperShaders(){
	glDeleteProgram(m_flipperProgram);
}

void CMyApp::InitGeometry()
{	
	//Post Process vao
	glGenVertexArrays(1,&m_frameVao);

}

void CMyApp::CleanGeometry()
{
	glDeleteVertexArrays(1, &m_frameVao);
	glDeleteVertexArrays(1, &m_dataBuff.texture);
	glDeleteVertexArrays(1, &m_guessBuff.texture);
	for(int j = 0; j < 10; j++){
		for(int i = 0; i < 3; i++){
			glDeleteVertexArrays(1, &m_frames[j][i].fbo);
		}
	}
	


}


void CMyApp::InitTextures()
{
	glCreateSamplers(1, &m_SamplerID);
	glSamplerParameteri(m_SamplerID, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
	glSamplerParameteri(m_SamplerID, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
	glSamplerParameteri(m_SamplerID, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
	glSamplerParameteri(m_SamplerID, GL_TEXTURE_MAG_FILTER, GL_LINEAR);

	for(int j = 0; j < 10; j++){
		std::stringstream ss;
		ss << "Assets/samples" << j << ".png";
		ImageRGBA Image = ImageFromFile( ss.str() );
		glCreateTextures( GL_TEXTURE_2D, 1, &m_numTextureID[j] );
		glTextureStorage2D( m_numTextureID[j], NumberOfMIPLevels(Image), GL_RGBA8, Image.width, Image.height );
		glTextureSubImage2D( m_numTextureID[j], 0, 0, 0, Image.width, Image.height, GL_RGBA, GL_UNSIGNED_BYTE, Image.data() );
		glGenerateTextureMipmap( m_numTextureID[j] );

		m_frames[j] = {
			CMyApp::MakeBuffer(M_WIDTH, M_HEIGHT),
			CMyApp::MakeBuffer(M_WIDTH, M_HEIGHT),
			CMyApp::MakeBuffer(M_WIDTH, M_HEIGHT)
		};
	}
	m_dataBuff = CMyApp::MakeBuffer(50*4, 20*7);
	m_guessBuff = CMyApp::MakeBuffer(50, 20);

}

void CMyApp::CleanTextures()
{
	glDeleteTextures( 1, &m_SamplerID );
	glDeleteTextures( 1, &m_dataBuff.texture );
	glDeleteTextures( 1, &m_guessBuff.texture );
	for(int j = 0; j < 10; j++){
		for(int i = 0; i < 3; i++){
			glDeleteTextures(1, &m_frames[j][i].texture);
		}
	}
}


bool CMyApp::Init()
{
	SetupDebugCallback();

	// Set a bluish clear color
	// glClear() will use this for clearing the color buffer.
	glClearColor(0.125f, 0.25f, 0.5f, 1.0f);

	//
	// OpenGL
	//

	glEnable(GL_CULL_FACE);	 // Enable discarding the back-facing faces.
	glCullFace(GL_BACK);     // GL_BACK: facets facing away from camera, GL_FRONT: facets facing towards the camera
	glEnable(GL_DEPTH_TEST); // Enable depth testing. (for overlapping geometry)
	//
	// Init functions
	//	

	InitGeometry();
	InitTextures();
	InitShaders(); // note: shaders might be recompiled of fixed function pipelines are changed

	return true;
}

void CMyApp::Clean()
{
	CleanGeometry();
	CleanTextures();
	CleanShaders();
}

void CMyApp::Update(const SUpdateInfo& updateInfo)
{
	m_ElapsedTimeInSec = updateInfo.ElapsedTimeInSec;
	m_delta_time = updateInfo.DeltaTimeInSec;

}


CMyApp::FrameBuffer CMyApp::MakeBuffer(int w, int h){
	CMyApp::FrameBuffer buffer{};

	glGenTextures(1,&buffer.texture);
	glBindTexture(GL_TEXTURE_2D,buffer.texture);
	glTexImage2D(GL_TEXTURE_2D, 0,GL_RGB16,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,nullptr);

	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);

	glGenFramebuffers(1, &buffer.fbo);
	glBindFramebuffer(GL_FRAMEBUFFER, buffer.fbo);
	glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D, buffer.texture,0);

	if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE)
		throw std::runtime_error("framebuffer incomplete");
	glBindFramebuffer(GL_FRAMEBUFFER,0);
	glBindTexture(GL_TEXTURE_2D,0);
	return buffer;
}
void CMyApp::SetUniforms(){
 
	glUniform1i(ul("mode"),m_mode);
	glUniform1f(ul("uiOffset"),m_ui_offset);
	glUniform1i(ul("kernelSize"), m_kernel_size);
	glUniform1f(ul("sigma"),m_sigma);
	glUniform1f(ul("tAccept"),m_threshold_accept);
	glUniform1i(ul("iterNo"),m_thin_iter_no);
	glUniform1f(ul("tLine"),m_threshold_line);
	glUniform1f(ul("tCircle"),m_threshold_circle);
	glUniform1f(ul("tHitH"),m_threshold_hit_h);
	glUniform1f(ul("tHitV"),m_threshold_hit_v);
	glUniform1f(ul("tHitC"),m_threshold_hit_c);
	glUniform1f(ul("t5"),m_threshold_5);
	glUniform1f(ul("t3"),m_threshold_3);
	glUniform1i(ul("debugPrim"), m_data_proc_debug_prim);
	glUniform1i(ul("debugDir"), m_data_proc_debug_dir);
	glUniform1i(ul("debugPos"), m_data_proc_debug_pos);
	glUniform1i(ul("debugVal"), m_data_proc_debug_val);
	glUniform1f(ul("maxError"),m_data_proc_max_error);
	
}


void CMyApp::DrawPass( GLuint srcTex, GLuint destFbo, int pixelX, int pixelY){
	
	int w, h;
	bool depth_test = glIsEnabled(GL_DEPTH_TEST);
	glDisable(GL_DEPTH_TEST);;
	if (destFbo == 0){
		w = m_viewPortX;
		h = m_viewportY;
	}
	else{
		w = 50*pixelX;
		h = 20*pixelY;
	}

	glBindFramebuffer(GL_FRAMEBUFFER, destFbo);
	glViewport(0,0,w,h);
	if (destFbo != 0){
		glClear(GL_COLOR_BUFFER_BIT);
	}

	glUseProgram(m_flipperProgram);

	CMyApp::SetUniforms();
	glActiveTexture(GL_TEXTURE0);
	glBindTexture(GL_TEXTURE_2D, srcTex);
	glUniform1i(glGetUniformLocation(m_flipperProgram,"srcImg"), 0);
	
	glBindVertexArray(m_frameVao);
	glDrawArrays(GL_TRIANGLES, 0,3);

	glBindVertexArray(0);
	glBindTexture(GL_TEXTURE_2D, 0);
	glBindFramebuffer(GL_FRAMEBUFFER, 0);
	glUseProgram(0);

	if (depth_test){
		glEnable(GL_DEPTH_TEST);
	}
}

void CMyApp::DrawMainScene()
{

	int n = -1;
	int disp_val = 0;
	auto buff = m_frames[m_disp_img];
	if (m_settings_changed > 0){
		m_settings_changed--;
		m_mode = M_COPY;
		CMyApp::DrawPass(m_numTextureID[m_disp_img], buff[(n+1)%2].fbo,28,28);
		n++;

		if (m_disp_mode >= ++disp_val){
			m_mode = M_THRESHOLD;
			CMyApp::DrawPass(buff[n%2].texture, buff[(n+1)%2].fbo,28,28);
			n++;
		}
		/*
		if (m_disp_mode >= ++disp_val){

			m_mode = M_DILATE;
			CMyApp::DrawPass(buff[n%2].texture, buff[(n+1)%2].fbo,28);
			n++;
			m_mode = M_ERODE;
			CMyApp::DrawPass(buff[n%2].texture, buff[(n+1)%2].fbo,28);
			n++;
		}
		*/
		if (m_disp_mode >= ++disp_val){
			m_mode = M_THIN;
			m_thin_iter_no = 0;
			for (int i = 0; i < m_thin_iter_cnt; i++) {
				m_thin_iter_no++;
				CMyApp::DrawPass(buff[n%2].texture, buff[(n+1)%2].fbo,28,28);
				n++;
			}
		}

		if (m_disp_mode >= ++disp_val){
			m_mode = M_DATA_PROC;
			CMyApp::DrawPass(buff[n%2].texture, m_dataBuff.fbo,4,7);
			if (m_disp_mode == disp_val){
				m_mode = M_COPY;
				CMyApp::DrawPass(m_dataBuff.texture, buff[n%2].fbo,28,28);
			}
		}
		if (m_disp_mode >= ++disp_val){
			m_mode = M_GUESS;
			CMyApp::DrawPass(m_dataBuff.texture, m_guessBuff.fbo,1,1);
			if (m_disp_mode == disp_val){
				m_mode = M_COPY;
				CMyApp::DrawPass(m_guessBuff.texture, buff[n%2].fbo,28,28);
			}
		}
		m_mode = M_COPY;
		CMyApp::DrawPass(buff[n%2].texture, buff[2].fbo,28,28);
	}
	m_mode = M_UI_BUFFER;
	CMyApp::DrawPass(buff[2].texture, 0,28,28);
}


void CMyApp::Render()
{
	glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

	DrawMainScene(); 

}

void CMyApp::RenderGUI()
{
	// ImGui DemoWindow
	
	if (ImGui::BeginMainMenuBar())
	{
		//
		// FPS calculation
		//
		{
			static float refresh_time = 0.1f;
			static float timer = 0;
			static int   frameCount = 0;
			static float fps = 0;

			timer += static_cast<float>(m_delta_time);
			++frameCount;
			if (timer > refresh_time) {
				fps = frameCount / timer;
				timer = 0;
				frameCount = 0;
			}

			ImGui::PushItemWidth(150.0f);
			if(ImGui::SliderInt("mode",&m_disp_mode, M_D_MIN, M_D_MAX)){
				m_settings_changed = 1;
			}
			ImGui::Separator();

			ImGui::PushItemWidth(150.0f);
			if(ImGui::SliderInt("Image",&m_disp_img, 0, 9)){
				m_settings_changed = 1;
			}
			ImGui::Separator();
	
			if (ImGui::BeginMenu("PostProcessing settings")){
				if(ImGui::SliderFloat("UI offset", &m_ui_offset,.5,1.2)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("Sigma",&m_sigma, 0.01, 2)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("Accept",&m_threshold_accept, 0.01, 1)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("Line",&m_threshold_line, 0.01, 2)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("circle",&m_threshold_circle, 0.01, 2)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderInt("Thin Iterations",&m_thin_iter_cnt, 0, 10)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("hit horizontal",&m_threshold_hit_h, 0.01, .5)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("hit vertical",&m_threshold_hit_v, 0.01, .5)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("hit circle",&m_threshold_hit_c, 0.01, .5)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("5",&m_threshold_5, 0.01, .5)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("3",&m_threshold_3, 0.01, 1)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderInt("Data Debug",&m_data_proc_debug_prim, 0, 1)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderInt("Data Dir",&m_data_proc_debug_dir, 0, 3)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderInt("Data Pos",&m_data_proc_debug_pos, 0, 6)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderInt("Data Val",&m_data_proc_debug_val, 0, 2)){
					m_settings_changed = 1;
				}
				if(ImGui::SliderFloat("Data Error",&m_data_proc_max_error, 0, 1)){
					m_settings_changed = 1;
				}

				ImGui::EndMenu();
			}

			ImGui::Separator();
			ImGui::Text("FPS: %d", static_cast<int>(fps));

		}
		ImGui::EndMainMenuBar();
	}

	// We set the size and position when we first run the program
	// (when the window is not in th imgui.ini file)
	ImGui::SetNextWindowPos(ImVec2(35, 85), ImGuiCond_FirstUseEver);
	ImGui::SetNextWindowSize(ImVec2(800, 150), ImGuiCond_FirstUseEver);

}

GLint CMyApp::ul(const char* uniformName) noexcept
{
	GLuint programID = 0;

	// Get the current program ID
	// https://registry.khronos.org/OpenGL-Refpages/gl4/html/glGet.xhtml
	glGetIntegerv(GL_CURRENT_PROGRAM, reinterpret_cast<GLint*>(&programID));
	// Knowing the program and the name of the uniform, let's get the location!
	// https://registry.khronos.org/OpenGL-Refpages/gl4/html/glGetUniformLocation.xhtml
	return glGetUniformLocation(programID, uniformName);
}

// https://wiki.libsdl.org/SDL2/SDL_KeyboardEvent
// https://wiki.libsdl.org/SDL2/SDL_Keysym
// https://wiki.libsdl.org/SDL2/SDL_Keycode
// https://wiki.libsdl.org/SDL2/SDL_Keymod

void CMyApp::KeyboardDown(const SDL_KeyboardEvent& key)
{
}

void CMyApp::KeyboardUp(const SDL_KeyboardEvent& key)
{
}

// https://wiki.libsdl.org/SDL2/SDL_MouseMotionEvent

void CMyApp::MouseMove(const SDL_MouseMotionEvent& mouse)
{
}

// https://wiki.libsdl.org/SDL2/SDL_MouseButtonEvent

void CMyApp::MouseDown(const SDL_MouseButtonEvent& mouse)
{
}

void CMyApp::MouseUp(const SDL_MouseButtonEvent& mouse)
{
}

// https://wiki.libsdl.org/SDL2/SDL_MouseWheelEvent

void CMyApp::MouseWheel(const SDL_MouseWheelEvent& wheel)
{
}

// New window size
void CMyApp::Resize(int _w, int _h)
{
	glViewport(0, 0, _w, _h);

	m_viewPortX = _w;
	m_viewportY = _h;
}
// Other SDL events
// https://wiki.libsdl.org/SDL2/SDL_Event

void CMyApp::OtherEvent(const SDL_Event& ev)
{
}
