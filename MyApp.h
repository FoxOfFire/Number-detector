#pragma once

// GLM
#include <glm/ext/vector_float2.hpp>
#include <glm/glm.hpp>
#include <glm/gtc/type_ptr.hpp>
#include <glm/gtx/transform.hpp>

// GLEW
#include <GL/glew.h>

// SDL
#include <SDL3/SDL.h>
#include <SDL3/SDL_opengl.h>

// Utils
#include "GLUtils.hpp"
#include "Camera.h"
#include "CameraManipulator.h"

#include "GLMeshShaderUtils.h"

// Standard
#include <array>


struct SUpdateInfo
{
	float ElapsedTimeInSec = 0.0f;	// Elapsed time since start of the program
	float DeltaTimeInSec = 0.0f;	// Elapsed time since last update
};

class CMyApp
{
public:
	CMyApp();
	~CMyApp();

	bool Init();
	void Clean();

	void Update(const SUpdateInfo&);
	void DrawMainScene();
	void Render();
	void RenderGUI();

	void KeyboardDown(const SDL_KeyboardEvent&);
	void KeyboardUp(const SDL_KeyboardEvent&);
	void MouseMove(const SDL_MouseMotionEvent&);
	void MouseDown(const SDL_MouseButtonEvent&);
	void MouseUp(const SDL_MouseButtonEvent&);
	void MouseWheel(const SDL_MouseWheelEvent&);
	void Resize(int, int);

	void OtherEvent(const SDL_Event&);
protected:
	void SetupDebugCallback();

	//
	// Variables
	//

	float	m_ElapsedTimeInSec		= 0.0f;
	float	m_delta_time			= 0.0f;


	// Camera
	int m_viewPortX = 1;
	int m_viewportY = 1;
	//
	// OpenGL stuff
	//

	// Uniform location query
	static GLint ul(const char* uniformName) noexcept;


	//postProcess
	GLuint m_flipperProgram = 0;

	// Light source

	// Shader initialization and termination
	void InitShaders();
	void CleanShaders();
	void InitMeshShaders();
	void CleanMeshShaders();
	
	void InitFlipperShaders();
	void CleanFlipperShaders();
	// 
	// Geometry variables
	// 

	// 
	// Buffers
	// 

	//
	// Mesh shader objects
	//

	void InitGeometry();
	void CleanGeometry();

	// Texture variables
	GLuint m_SamplerID = 0;
	std::array<GLuint,10> m_numTextureID ;

	int m_settings_changed = 2;

	//settings
	int m_hysteresis_iter = 200;
	int m_disp_mode = M_D_BASE;
	int m_disp_img = 0;

	//uniforms
	int m_mode = M_COPY;
	GLfloat m_ui_offset = 1.015;
	GLint m_kernel_size = 10;
	GLfloat m_sigma = .4;
	GLuint m_last_hyst = 0;
	GLfloat m_threshold_lower = .04;
	GLfloat m_threshold_upper = .09;

	//Shader Modes:
	static const int M_COPY = 0;
	static const int M_UI_BUFFER = 1;
	static const int M_NONMAX = 2;
	static const int M_THRESHOLD = 3;
	static const int M_HYSTERESYS = 4;
	static const int M_GAUSS = 5;

	


	//Display Modes:
	static const int M_D_BASE = 0;
	static const int M_D_GAUSS = 1;
	static const int M_D_NONMAX = 2;
	static const int M_D_HYST = 3;

	static const int M_MAXVAL = M_D_HYST;


	static const int M_WIDTH = 50*28;
	static const int M_HEIGHT = 20*28;


	struct FrameBuffer{
		GLuint texture = 0;
		GLuint fbo = 0;
	};
	std::array<std::array<FrameBuffer,3>,10> m_frames;
	FrameBuffer m_dataBuff;
	GLuint m_frameVao;

	FrameBuffer MakeBuffer(int w, int h);
	void SetUniforms();
	void DrawPass( GLuint srcTex, GLuint destFbo);

	void DisplayPostProcessedImage(GLuint tex);

	// Texture initialization and termination
	void InitTextures();
	void CleanTextures();
};
