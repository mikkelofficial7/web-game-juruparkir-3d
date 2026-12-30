// The finer look of objects on Ultra (computers only; see RULE.md 10a): soft
// shadows that are sharp where a thing touches the ground, relief on rough
// surfaces, a lacquer coat on vehicles, and softer skin and cloth.
//
// All of it sits behind one switch in the shaders. three.js already compiles
// every lit material anew per kind of shadow map, and this game uses the
// "basic" kind for nothing else, so choosing that kind is the switch: the other
// presets run exactly the shaders they always did.

import * as THREE from 'three';

/** For `renderer.shadowMap.type`: draw with the finer shaders. */
export const FINE_SHADOWS = THREE.BasicShadowMap;
/** GLSL condition around everything that is only drawn on Ultra. */
export const FINE = 'defined( SHADOWMAP_TYPE_BASIC )';
/** Near and far of the sun's shadow camera are this far apart (m): shadow depths in metres. */
export const SUN_DEPTH = 189;

// `shadowRadius` holds the share of the shadow map that one metre takes.
const SOFT = /* glsl */ `
#if ${FINE} && defined( USE_SHADOWMAP )
  vec2 fineDisc( int i, float n, float turn ) {
    float r = sqrt( ( float( i ) + 0.5 ) / n ), a = float( i ) * 2.39996 + turn;
    return vec2( cos( a ), sin( a ) ) * r;
  }
  float fineShadow( sampler2D map, vec2 size, float perMetre, vec3 at, vec3 dx, vec3 dy ) {
    // How the lit surface itself runs through the shadow map, so that it does not shade itself.
    float det = dx.x * dy.y - dx.y * dy.x;
    vec2 slope = abs( det ) > 1e-14 ? vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det : vec2( 0.0 );
    slope = clamp( slope, vec2( -6.0 / perMetre / ${SUN_DEPTH.toFixed(1)} ), vec2( 6.0 / perMetre / ${SUN_DEPTH.toFixed(1)} ) ) ;
    slope *= step( length( slope ) * perMetre * ${SUN_DEPTH.toFixed(1)}, 5.9 );
    float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832;
    float wide = 0.14 * perMetre, sum = 0.0, hits = 0.0;
    for ( int i = 0; i < 10; i ++ ) {
      vec2 o = fineDisc( i, 10.0, turn ) * wide;
      float d = unpackRGBAToDepth( texture2D( map, at.xy + o ) );
      if ( d < at.z + dot( slope, o ) ) { sum += d; hits += 1.0; }
    }
    if ( hits < 0.5 ) return 1.0;
    float gap = max( 0.0, at.z - sum / hits ) * ${SUN_DEPTH.toFixed(1)};
    float soft = max( clamp( gap * 0.007, 0.01, 0.14 ) * perMetre, 1.4 / size.x );
    float lit = 0.0;
    for ( int i = 0; i < 20; i ++ ) {
      vec2 o = fineDisc( i, 20.0, turn ) * soft;
      lit += step( at.z + dot( slope, o ), unpackRGBAToDepth( texture2D( map, at.xy + o ) ) );
    }
    return lit / 20.0;
  }
#endif
`;

// Rough surfaces get the relief that their picture shows: darker is deeper.
// Signs, plates and glossy things (printed, not carved) stay flat.
const RELIEF = /* glsl */ `
#if ${FINE} && defined( USE_MAP ) && ! defined( USE_BUMPMAP ) && ! defined( USE_NORMALMAP ) && ! defined( USE_EMISSIVEMAP ) && ! defined( USE_ALPHATEST )
{
  vec2 fineX = dFdx( vMapUv ), fineY = dFdy( vMapUv );
  const vec3 grey = vec3( 0.3, 0.6, 0.1 );
  float h0 = dot( texture2D( map, vMapUv ).rgb, grey );
  float hx = dot( texture2D( map, vMapUv + fineX ).rgb, grey ) - h0, hy = dot( texture2D( map, vMapUv + fineY ).rgb, grey ) - h0;
  vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
  vec3 r1 = cross( py, normal ), r2 = cross( normal, px );
  float det = dot( px, r1 ) * faceDirection;
  // 6 mm between black and white, fading where a pixel covers more than the grain.
  float deep = 0.006 * smoothstep( 0.62, 0.8, roughnessFactor ) * ( 1.0 - smoothstep( 6.0, 22.0, length( vViewPosition ) ) );
  normal = normalize( max( abs( det ), 1e-9 ) * normal - sign( det ) * ( hx * r1 + hy * r2 ) * deep );
}
#endif
`;

// A surface mirrors nothing that lies behind itself.
const HORIZON = /* glsl */ `
#if ${FINE} && defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{
  float over = saturate( 1.0 + dot( reflect( - geometryViewDir, geometryNormal ), nonPerturbedNormal ) );
  radiance *= over * over;
}
#endif
`;

/** Clear lacquer over body paint: a second, sharper mirror that grows towards the edges. `gloss`: where there is any. */
export const LACQUER = (gloss: string): string => /* glsl */ `
#if ${FINE} && defined( USE_ENVMAP )
{
  float coat = ( ${gloss} ) * ( 1.0 - smoothstep( 0.2, 0.6, roughnessFactor ) );
  float edge = 0.04 + 0.96 * pow( 1.0 - saturate( dot( nonPerturbedNormal, geometryViewDir ) ), 5.0 );
  vec3 sharp = getIBLRadiance( geometryViewDir, nonPerturbedNormal, 0.06 );
  // Dimmed like the paint under it where houses stand before the sky.
  vec3 blunt = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
  sharp *= clamp( dot( radiance, vec3( 0.333 ) ) / max( dot( blunt, vec3( 0.333 ) ), 1e-4 ), 0.0, 1.0 );
  reflectedLight.indirectDiffuse *= 1.0 - edge * coat;
  reflectedLight.directDiffuse *= 1.0 - edge * coat;
  reflectedLight.indirectSpecular = mix( reflectedLight.indirectSpecular, max( reflectedLight.indirectSpecular, sharp ), edge * coat ) + sharp * edge * coat * 0.5;
}
#endif
`;

/** People: light glows warm through skin where it falls off, and cloth catches it along its edge. */
export const PEOPLE = /* glsl */ `
#if ${FINE}
{
  float rim = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) );
  if ( vKind < 0.5 ) {
    vec3 lit = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.02 ) );
    float dim = 1.0 - smoothstep( 0.0, 0.7, dot( lit, vec3( 0.333 ) ) );
    reflectedLight.directDiffuse *= mix( vec3( 1.0 ), vec3( 1.35, 0.98, 0.86 ), dim );
    reflectedLight.indirectDiffuse *= vec3( 1.05, 0.99, 0.96 );
  } else if ( vKind < 1.5 || vKind > 2.5 ) {
    float fuzz = pow( rim, 3.0 ) * 0.45;
    reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * fuzz;
    reflectedLight.directDiffuse += reflectedLight.directDiffuse * fuzz;
  }
}
#endif
`;

/** Put the switch into the shaders of three.js. Before the first material is drawn. */
export function installFineShading(): void {
  const c = THREE.ShaderChunk as Record<string, string>;
  if (c.shadowmap_pars_fragment.includes('fineShadow')) return;
  const put = (chunk: string, at: string, what: string) => {
    if (!c[chunk].includes(at)) throw new Error(`three.js changed: ${chunk}`);
    c[chunk] = c[chunk].replace(at, what);
  };
  const head = 'float getShadow( sampler2D shadowMap';
  put('shadowmap_pars_fragment', head, `${SOFT.replace(/\$/g, '$$$$')}\n\t${head}`);
  put('shadowmap_pars_fragment', 'shadowCoord.z += shadowBias;', `shadowCoord.z += shadowBias;
		#if ${FINE}
			vec3 fineDx = dFdx( shadowCoord.xyz ), fineDy = dFdy( shadowCoord.xyz );
		#endif`);
  put('shadowmap_pars_fragment', 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', `
			shadow = fineShadow( shadowMap, shadowMapSize, shadowRadius, shadowCoord.xyz, fineDx, fineDy );`);
  c.normal_fragment_maps += RELIEF;
  c.lights_fragment_maps += HORIZON;
}
