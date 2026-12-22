/**
 * Finger / mouse signature pad. Strokes are stored as SVG path data so the
 * signature can be redrawn anywhere (screen, printed consent) at any size.
 */
import { useRef, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Signature } from '@/data/types';
import { C, R } from '@/lib/theme';
import { Button, Row, T } from './ui';

export function SignaturePad({ onChange, height = 170 }: { onChange: (s: Signature | undefined) => void; height?: number }) {
  const [paths, setPaths] = useState<string[]>([]);
  const [current, setCurrent] = useState('');
  const width = useRef(300);
  const cur = useRef('');

  const point = (e: GestureResponderEvent) => `${e.nativeEvent.locationX.toFixed(1)} ${e.nativeEvent.locationY.toFixed(1)}`;

  const clear = () => {
    setPaths([]);
    onChange(undefined);
  };

  return (
    <View style={{ gap: 6 }}>
      <View
        onLayout={(e: LayoutChangeEvent) => (width.current = e.nativeEvent.layout.width)}
        style={{ height, borderWidth: 1, borderColor: C.border, borderStyle: 'dashed', borderRadius: R.md, backgroundColor: '#FBFCFD', overflow: 'hidden' }}
        // Claim the touch before a surrounding ScrollView can start scrolling.
        onStartShouldSetResponderCapture={() => true}
        onMoveShouldSetResponderCapture={() => true}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          cur.current = 'M' + point(e);
          setCurrent(cur.current);
        }}
        onResponderMove={(e) => {
          cur.current += ' L' + point(e);
          setCurrent(cur.current);
        }}
        onResponderRelease={() => {
          if (cur.current.includes('L')) {
            const next = [...paths, cur.current];
            setPaths(next);
            onChange({ width: width.current, height, paths: next });
          }
          cur.current = '';
          setCurrent('');
        }}>
        <Svg width="100%" height="100%" pointerEvents="none">
          {[...paths, current].filter(Boolean).map((d, i) => (
            <Path key={i} d={d} stroke={C.text} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
        {!paths.length && !current && (
          <T variant="muted" style={{ position: 'absolute', alignSelf: 'center', top: height / 2 - 10 }}>
            Sign here
          </T>
        )}
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small">Use a finger, stylus or mouse.</T>
        <Button small variant="ghost" icon="refresh" title="Clear" onPress={clear} />
      </Row>
    </View>
  );
}

/** Read-only rendering of a stored signature. */
export function SignatureView({ sig, height = 90 }: { sig: Signature; height?: number }) {
  return (
    <View style={{ height, width: '100%', maxWidth: 360 }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${sig.width} ${sig.height}`} preserveAspectRatio="xMinYMid meet">
        {sig.paths.map((d, i) => (
          <Path key={i} d={d} stroke={C.text} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

/** Signature as inline SVG markup, for printed documents. */
export const signatureSvg = (sig: Signature) =>
  `<svg width="260" height="${Math.round((260 * sig.height) / sig.width)}" viewBox="0 0 ${sig.width} ${sig.height}">${sig.paths
    .map((d) => `<path d="${d}" stroke="#0f172a" stroke-width="2.2" fill="none" stroke-linecap="round"/>`)
    .join('')}</svg>`;
