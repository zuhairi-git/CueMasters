// The parts of Babylon.js that the 3D view uses, each from its own file. Imported from its front door ('@babylonjs/core') the library comes
// whole, five times the size, because every file in it says that it does something when it is loaded. So the game imports 3D from here only
// (tests/babylon.test.mjs), and whatever a new feature needs is added here.
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import { CreateDashedLines, CreateLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder.js';
import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder.js';
// These add to the classes below when they are loaded. Without them nothing complains until the moment they are missed, in the middle of a match.
import '@babylonjs/core/Culling/ray.js'; // scene.pick
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js'; // shadows are drawn with the scene
// The library fetches its shaders when it first draws with them. They come with the game instead: no wait at the table, and none without a connection.
import '@babylonjs/core/Shaders/default.vertex.js';
import '@babylonjs/core/Shaders/default.fragment.js';
import '@babylonjs/core/Shaders/color.vertex.js';
import '@babylonjs/core/Shaders/color.fragment.js';
import '@babylonjs/core/Shaders/shadowMap.vertex.js';
import '@babylonjs/core/Shaders/shadowMap.fragment.js';
import '@babylonjs/core/Shaders/depthBoxBlur.fragment.js';
import '@babylonjs/core/Shaders/ShadersInclude/shadowMapFragmentSoftTransparentShadow.js';

export { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
export { Camera } from '@babylonjs/core/Cameras/camera.js';
export { Engine } from '@babylonjs/core/Engines/engine.js';
export { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
export { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
export { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
export { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
export { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters.js';
export { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
export { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
export { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
export { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
export { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
export { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
export { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
export { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
export { Mesh } from '@babylonjs/core/Meshes/mesh.js';
export { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
export { Scene } from '@babylonjs/core/scene.js';
/** Babylon's own MeshBuilder with the shapes of this game: the library's brings thirty more. */
export const MeshBuilder = { CreateBox, CreateCylinder, CreateDashedLines, CreateDisc, CreateGround, CreateLines, CreateLineSystem, CreateRibbon, CreateSphere, CreateTorus };
