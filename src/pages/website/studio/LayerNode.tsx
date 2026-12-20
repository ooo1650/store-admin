/** Poster Studio: make advertising pictures in the browser (react-konva), then download them or put them straight on
 *  the website as a hero slide, pop-up or banner. Documents are plain JSON (api/website.ts Layer types). */
import "@fontsource/anton/400.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/700.css";

import type Konva from "konva";
import { useEffect, useState } from "react";
import { Circle, Group, Image as KImage, Rect, Star, Text } from "react-konva";
import type { Layer } from "../../../api/website";

export function useImg(src: string | undefined) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) return;
    const i = new window.Image();
    i.crossOrigin = "anonymous"; // same-origin in dev; S3 in production needs CORS for canvas export
    i.onload = () => setImg(i);
    i.src = src;
    return () => {
      i.onload = null;
    };
  }, [src]);
  return img;
}

export type NodeProps = {
  l: Layer;
  nodes: Map<string, Konva.Node>;
  onSelect: () => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (p: { x: number; y: number }) => void;
  onTransformEnd: (p: Partial<Layer>) => void;
};

export function LayerNode({ l, nodes, onSelect, onDragMove, onDragEnd, onTransformEnd }: NodeProps) {
  const img = useImg(l.type === "image" ? l.src : undefined);
  const reg = (n: Konva.Node | null) => {
    if (n) nodes.set(l.id, n);
    else nodes.delete(l.id);
  };
  const common = {
    ref: reg,
    draggable: !l.locked,
    rotation: l.rotation,
    opacity: l.opacity ?? 1,
    onMouseDown: onSelect,
    onTap: onSelect,
    onDragStart: onSelect,
    onDragMove,
  };
  const centred = (w: number, h: number) => ({
    x: l.x + w / 2,
    y: l.y + h / 2,
    offsetX: w / 2,
    offsetY: h / 2,
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) =>
      onDragEnd({ x: e.target.x() - w / 2, y: e.target.y() - h / 2 }),
  });
  const reset = (n: Konva.Node) => {
    const sx = n.scaleX(),
      sy = n.scaleY();
    n.scaleX(1);
    n.scaleY(1);
    return { sx, sy };
  };

  switch (l.type) {
    case "rect":
      return (
        <Rect
          {...common}
          {...centred(l.width, l.height)}
          width={l.width}
          height={l.height}
          fill={l.fill}
          cornerRadius={l.cornerRadius}
          stroke={l.stroke}
          strokeWidth={l.strokeWidth}
          onTransformEnd={(e) => {
            const n = e.target;
            const { sx, sy } = reset(n);
            const w = Math.max(10, l.width * sx),
              h = Math.max(10, l.height * sy);
            onTransformEnd({ width: w, height: h, x: n.x() - w / 2, y: n.y() - h / 2, rotation: n.rotation() });
          }}
        />
      );
    case "image":
      return (
        <KImage
          {...common}
          {...centred(l.width, l.height)}
          image={img ?? undefined}
          width={l.width}
          height={l.height}
          shadowColor="#000"
          shadowBlur={l.shadow ? l.width * 0.05 : 0}
          shadowOffsetY={l.shadow ? l.height * 0.06 : 0}
          shadowOpacity={l.shadow ? 0.28 : 0}
          onTransformEnd={(e) => {
            const n = e.target;
            const { sx, sy } = reset(n);
            const w = Math.max(10, l.width * sx),
              h = Math.max(10, l.height * sy);
            onTransformEnd({ width: w, height: h, x: n.x() - w / 2, y: n.y() - h / 2, rotation: n.rotation() });
          }}
        />
      );
    case "text":
      return (
        <Text
          {...common}
          x={l.x}
          y={l.y}
          width={l.width}
          text={l.uppercase ? l.text.toUpperCase() : l.text}
          fontFamily={`"${l.fontFamily}"`}
          fontSize={l.fontSize}
          fontStyle={l.fontStyle}
          fill={l.fill}
          align={l.align}
          letterSpacing={l.letterSpacing}
          lineHeight={l.lineHeight}
          textDecoration={l.textDecoration}
          onDragEnd={(e) => onDragEnd({ x: e.target.x(), y: e.target.y() })}
          onTransformEnd={(e) => {
            const n = e.target;
            const { sx, sy } = reset(n);
            onTransformEnd({
              x: n.x(),
              y: n.y(),
              rotation: n.rotation(),
              width: Math.max(20, l.width * sx),
              fontSize: Math.abs(sy - 1) > 0.01 ? Math.max(8, Math.round(l.fontSize * sy)) : l.fontSize,
            });
          }}
        />
      );
    case "circle":
      return (
        <Circle
          {...common}
          x={l.x}
          y={l.y}
          radius={l.radius}
          fill={l.fill}
          stroke={l.stroke}
          strokeWidth={l.strokeWidth}
          onDragEnd={(e) => onDragEnd({ x: e.target.x(), y: e.target.y() })}
          onTransformEnd={(e) => {
            const n = e.target;
            const { sx, sy } = reset(n);
            onTransformEnd({
              x: n.x(),
              y: n.y(),
              radius: Math.max(5, l.radius * Math.max(sx, sy)),
              rotation: n.rotation(),
            });
          }}
        />
      );
    case "badge":
      return (
        <Group
          {...common}
          x={l.x}
          y={l.y}
          onDragEnd={(e) => onDragEnd({ x: e.target.x(), y: e.target.y() })}
          onTransformEnd={(e) => {
            const n = e.target;
            const { sx, sy } = reset(n);
            const k = Math.max(sx, sy);
            onTransformEnd({
              x: n.x(),
              y: n.y(),
              radius: Math.max(10, l.radius * k),
              fontSize: Math.max(8, l.fontSize * k),
              rotation: n.rotation(),
            });
          }}
        >
          <Star numPoints={l.points} innerRadius={l.radius * 0.84} outerRadius={l.radius} fill={l.fill} />
          <Text
            x={-l.radius}
            y={-l.radius}
            width={l.radius * 2}
            height={l.radius * 2}
            align="center"
            verticalAlign="middle"
            text={l.text}
            fontFamily={`"${l.fontFamily}"`}
            fontSize={l.fontSize}
            fill={l.textFill}
            lineHeight={0.95}
            listening={false}
          />
        </Group>
      );
  }
}
