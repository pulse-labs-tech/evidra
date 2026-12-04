# N-API addon around whisper.cpp v1.9.1 (pinned in fetch-whisper.mjs).
# Built by build.mjs through cmake-js; produces build/Release/evidra_whisper.node
# with whisper and ggml linked statically, so the addon is a single file.

cmake_minimum_required(VERSION 3.21)
cmake_policy(SET CMP0091 NEW) # CMAKE_MSVC_RUNTIME_LIBRARY
cmake_policy(SET CMP0042 NEW)
# Electron 44 and later need macOS 13; the addon must not need anything newer
set(CMAKE_OSX_DEPLOYMENT_TARGET "13.0" CACHE STRING "" FORCE)
project(evidra_whisper CXX C)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
# Electron ships no MSVC runtime: link it statically
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_SERVER OFF CACHE BOOL "" FORCE)
# OpenMP on MSVC needs vcomp140.dll next to the addon at runtime
option(EVIDRA_OPENMP "Use OpenMP for ggml threads" OFF)
set(GGML_OPENMP ${EVIDRA_OPENMP} CACHE BOOL "" FORCE)

if(CMAKE_SYSTEM_PROCESSOR MATCHES "AMD64|x86_64|x64")
  # portable x64 build (any AVX2 CPU: Windows, Linux, Intel Macs from 2013), not
  # -march=native of the build machine, which would crash on an older CPU
  set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
  set(GGML_AVX ON CACHE BOOL "" FORCE)
  set(GGML_AVX2 ON CACHE BOOL "" FORCE)
  set(GGML_FMA ON CACHE BOOL "" FORCE)
  set(GGML_F16C ON CACHE BOOL "" FORCE)
endif()
# macOS on Apple silicon: whisper.cpp enables Metal (embedded shader library) by default.

add_subdirectory(whisper.cpp)

add_library(${PROJECT_NAME} SHARED src/addon.cc ${CMAKE_JS_SRC})
set_target_properties(${PROJECT_NAME} PROPERTIES PREFIX "" SUFFIX ".node")
target_include_directories(${PROJECT_NAME} PRIVATE ${CMAKE_JS_INC})
target_link_libraries(${PROJECT_NAME} PRIVATE whisper ${CMAKE_JS_LIB})

execute_process(
  COMMAND node -p "require('node-addon-api').include"
  WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
  OUTPUT_VARIABLE NODE_ADDON_API_DIR
  OUTPUT_STRIP_TRAILING_WHITESPACE)
string(REPLACE "\"" "" NODE_ADDON_API_DIR ${NODE_ADDON_API_DIR})
target_include_directories(${PROJECT_NAME} PRIVATE ${NODE_ADDON_API_DIR})
target_compile_definitions(${PROJECT_NAME} PRIVATE NAPI_VERSION=8 NODE_ADDON_API_DISABLE_DEPRECATED)

if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # the addon is loaded by whichever Linux the user runs: carry the C++ runtime with it
  target_link_options(${PROJECT_NAME} PRIVATE -static-libstdc++ -static-libgcc)
endif()

if(MSVC AND CMAKE_JS_NODELIB_DEF AND CMAKE_JS_NODELIB_TARGET)
  # node.lib from node-api-headers, resolved against the host (electron.exe) at load time
  execute_process(COMMAND ${CMAKE_AR} /def:${CMAKE_JS_NODELIB_DEF} /out:${CMAKE_JS_NODELIB_TARGET} ${CMAKE_STATIC_LINKER_FLAGS})
endif()
