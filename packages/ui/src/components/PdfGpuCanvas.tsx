import React, { useEffect, useRef } from "react";
import type { RenderedPageBitmap } from "@pdfjutsu/shared";

export type RenderBackend = "webgl2" | "webgl" | "canvas2d";

export interface PdfGpuCanvasProps {
  bitmap: RenderedPageBitmap;
  displayWidth: number;
  displayHeight: number;
  onBackendDetected?: (backend: RenderBackend) => void;
}

const VERT_SRC = `
attribute vec2 aPos;
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
void main() {
  gl_FragColor = texture2D(uTex, vUv);
}
`;

interface GlState {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  program: WebGLProgram;
  texture: WebGLTexture;
  posBuffer: WebGLBuffer;
  uvBuffer: WebGLBuffer;
  backend: "webgl2" | "webgl";
}

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initWebGl(canvas: HTMLCanvasElement): GlState | null {
  const opts: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
  };

  let backend: "webgl2" | "webgl" = "webgl2";
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl2", opts);
  } catch {
    gl = null;
  }
  if (!gl) {
    backend = "webgl";
    try {
      gl = canvas.getContext("webgl", opts);
    } catch {
      gl = null;
    }
  }
  if (!gl) return null;

  const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const posBuffer = gl.createBuffer();
  const uvBuffer = gl.createBuffer();
  const texture = gl.createTexture();
  if (!posBuffer || !uvBuffer || !texture) {
    if (posBuffer) gl.deleteBuffer(posBuffer);
    if (uvBuffer) gl.deleteBuffer(uvBuffer);
    if (texture) gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const aUv = gl.getAttribLocation(program, "aUv");
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const uTex = gl.getUniformLocation(program, "uTex");
  if (uTex) gl.uniform1i(uTex, 0);

  return { gl, program, texture, posBuffer, uvBuffer, backend };
}

/**
 * Local GPU-accelerated PDF page renderer.
 * Uses WebGL2 (falling back to WebGL, then Canvas 2D) to upload PDFium WASM RGBA bitmaps
 * strictly onto the user's own GPU with zero external requests.
 */
export const PdfGpuCanvas: React.FC<PdfGpuCanvasProps> = ({
  bitmap,
  displayWidth,
  displayHeight,
  onBackendDetected,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glStateRef = useRef<GlState | null>(null);
  const backendRef = useRef<RenderBackend | null>(null);
  const onBackendRef = useRef(onBackendDetected);
  onBackendRef.current = onBackendDetected;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const glState = initWebGl(canvas);
    if (glState) {
      glStateRef.current = glState;
      backendRef.current = glState.backend;
      onBackendRef.current?.(glState.backend);
    } else {
      glStateRef.current = null;
      backendRef.current = "canvas2d";
      onBackendRef.current?.("canvas2d");
    }

    return () => {
      const s = glStateRef.current;
      if (s) {
        s.gl.deleteTexture(s.texture);
        s.gl.deleteBuffer(s.posBuffer);
        s.gl.deleteBuffer(s.uvBuffer);
        s.gl.deleteProgram(s.program);
        glStateRef.current = null;
      }
      backendRef.current = null;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== bitmap.width) canvas.width = bitmap.width;
    if (canvas.height !== bitmap.height) canvas.height = bitmap.height;

    const glState = glStateRef.current;
    if (glState) {
      const { gl, texture, program } = glState;
      gl.viewport(0, 0, bitmap.width, bitmap.height);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const pixels = new Uint8Array(
        bitmap.rgba.buffer as ArrayBuffer,
        bitmap.rgba.byteOffset,
        bitmap.rgba.byteLength,
      );
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        bitmap.width,
        bitmap.height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    const img = new ImageData(
      new Uint8ClampedArray(bitmap.rgba.buffer as ArrayBuffer, bitmap.rgba.byteOffset, bitmap.rgba.byteLength),
      bitmap.width,
      bitmap.height,
    );
    ctx.putImageData(img, 0, 0);
  }, [bitmap]);

  return (
    <canvas
      ref={canvasRef}
      data-render-backend={backendRef.current ?? "canvas2d"}
      style={{ display: "block", width: displayWidth, height: displayHeight }}
    />
  );
};
