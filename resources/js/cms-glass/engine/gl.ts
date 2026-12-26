// Part of the CMS glass engine (GlassEngine.ts); moved here unchanged on 2026-12-26.

export function compile(gl: WebGLRenderingContext, type: number, src: string) {
    const sh = gl.createShader(type) as WebGLShader;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);

    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(sh));
    }

    return sh;
}

export function program(gl: WebGLRenderingContext, vs: string, fs: string) {
    const p = gl.createProgram() as WebGLProgram;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);

    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}
