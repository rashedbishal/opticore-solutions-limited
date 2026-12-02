/**
 * Minimal WebGL2 helpers for the glass renderer. The renderer only draws
 * two full-screen shader passes, so a 3D library would be dead weight.
 */

export class ShaderError extends Error {}

export interface Program {
    program: WebGLProgram;
    uniform: (name: string) => WebGLUniformLocation | null;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
    const shader = gl.createShader(type);

    if (!shader) {
        throw new ShaderError('Could not create shader');
    }

    gl.shaderSource(shader, `#version 300 es\n${source}`);
    gl.compileShader(shader);

    if (
        !gl.getShaderParameter(shader, gl.COMPILE_STATUS) &&
        !gl.isContextLost()
    ) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);

        throw new ShaderError(log ?? 'Shader compile failed');
    }

    return shader;
}

export function createProgram(
    gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
): Program {
    const vs = compile(gl, gl.VERTEX_SHADER, vertex);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();

    if (!program) {
        throw new ShaderError('Could not create program');
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (
        !gl.getProgramParameter(program, gl.LINK_STATUS) &&
        !gl.isContextLost()
    ) {
        throw new ShaderError(
            gl.getProgramInfoLog(program) ?? 'Program link failed',
        );
    }

    const cache = new Map<string, WebGLUniformLocation | null>();

    return {
        program,
        uniform: (name) => {
            if (!cache.has(name)) {
                cache.set(name, gl.getUniformLocation(program, name));
            }

            return cache.get(name) ?? null;
        },
    };
}

/** A colour texture with a full mip chain, rendered into via a framebuffer. */
export class MipTarget {
    texture: WebGLTexture;
    framebuffer: WebGLFramebuffer;

    constructor(
        private readonly gl: WebGL2RenderingContext,
        public width: number,
        public height: number,
    ) {
        this.texture = gl.createTexture() as WebGLTexture;
        this.framebuffer = gl.createFramebuffer() as WebGLFramebuffer;
        this.allocate();
    }

    private allocate() {
        const gl = this.gl;
        const levels =
            Math.floor(Math.log2(Math.max(this.width, this.height))) + 1;
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texStorage2D(
            gl.TEXTURE_2D,
            levels,
            gl.RGBA8,
            this.width,
            this.height,
        );
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.LINEAR_MIPMAP_LINEAR,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            this.texture,
            0,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    /** Storage is immutable, so a new size needs a new texture. */
    resize(width: number, height: number) {
        if (width === this.width && height === this.height) {
            return;
        }

        this.gl.deleteTexture(this.texture);
        this.texture = this.gl.createTexture() as WebGLTexture;
        this.width = width;
        this.height = height;
        this.allocate();
    }

    dispose() {
        this.gl.deleteTexture(this.texture);
        this.gl.deleteFramebuffer(this.framebuffer);
    }
}

/** A float RGBA texture read with texelFetch (no filtering needed). */
export function createFloatTexture(
    gl: WebGL2RenderingContext,
    width: number,
    height: number,
) {
    const texture = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    return texture;
}

/** A texture filled from a 2D canvas (the label atlas). */
export function createCanvasTexture(gl: WebGL2RenderingContext) {
    const texture = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return texture;
}
