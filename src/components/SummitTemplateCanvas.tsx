import { useEffect, useRef, useState } from 'react';
import { Stage, Layer, Rect, Text, Image as CanvasImage } from 'react-konva';
import type Konva from 'konva';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import type { SummitTemplate, TemplateLayer, TicketValues } from '@/lib/summit-template';
import { fillTemplateText } from '@/lib/summit-template';
import { signedSummitImage } from '@/lib/summit-images';
import { useQuery } from '@tanstack/react-query';

function ImageLayer({ path, onReady, ...props }: { path: string; onReady: (path: string) => void; x: number; y: number; width: number; height: number; draggable?: boolean; onClick?: () => void; onTap?: () => void; onDragEnd?: (event: Konva.KonvaEventObject<DragEvent>) => void }) {
  const url = useQuery({ queryKey: ['summit-image', path], queryFn: () => signedSummitImage(path), staleTime: 240_000, retry: false });
  const [image, setImage] = useState<HTMLImageElement>();
  useEffect(() => {
    if (!url.data) return;
    let active = true;
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { if (active) { setImage(img); onReady(path); } };
    img.src = url.data;
    return () => { active = false; };
  }, [url.data, path, onReady]);
  if (url.error) return <Text x={props.x} y={props.y} text="Image unavailable" fill="#ffffff" />;
  return <CanvasImage image={image} {...props} />;
}

export function SummitTemplateCanvas({ template, background, values, selected, onSelect, onChange, onPrepared, editable = false }: {
  template: SummitTemplate; background: string | null; values: TicketValues; selected?: string;
  onSelect?: (id: string) => void; onChange?: (layer: TemplateLayer) => void; onPrepared?: (blob: Blob | null) => void; editable?: boolean;
}) {
  const stage = useRef<Konva.Stage>(null);
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(650);
  const [ready, setReady] = useState<string[]>([]);
  const onReady = useRef((path: string) => setReady(previous => previous.includes(path) ? previous : [...previous, path])).current;
  useEffect(() => {
    const observer = new ResizeObserver(entries => setWidth(Math.max(100, entries[0].contentRect.width)));
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const scale = Math.min(1, width / template.width);
  const paths = [background, ...template.layers.filter(l => l.kind === 'image').map(l => l.src)].filter(Boolean);
  const imagesReady = paths.every(path => ready.includes(path!));
  useEffect(() => {
    if (!onPrepared) return;
    onPrepared(null);
    if (!imagesReady || !stage.current) return;
    let active = true;
    document.fonts.ready.then(async () => {
      stage.current?.draw();
      const blob = await stage.current?.toBlob({ pixelRatio: 1 / scale });
      if (active && blob) onPrepared(blob);
    });
    return () => { active = false; };
  }, [template, background, values, imagesReady, scale, onPrepared]);
  const draw = <Stage ref={stage} width={template.width * scale} height={template.height * scale} scaleX={scale} scaleY={scale}>
    <Layer>
      <Rect width={template.width} height={template.height} fill={template.backgroundColor} />
      {background && <ImageLayer path={background} onReady={onReady} x={0} y={0} width={template.width} height={template.height} />}
      {template.layers.map(layer => {
        const common = { x: layer.x, y: layer.y, width: layer.width, height: layer.height, draggable: editable,
          onClick: () => onSelect?.(layer.id), onTap: () => onSelect?.(layer.id),
          onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => onChange?.({ ...layer, x: Math.round(Math.max(0, Math.min(template.width - 1, e.target.x()))), y: Math.round(Math.max(0, Math.min(template.height - 1, e.target.y()))) }) };
        return layer.kind === 'text' ? <Text key={layer.id} {...common} text={fillTemplateText(layer.text, values)} fontSize={layer.fontSize} fill={layer.color} fontFamily="Arial" fontStyle={layer.bold ? 'bold' : 'normal'} /> : <ImageLayer key={layer.id} {...common} path={layer.src} onReady={onReady} />;
      })}
      {editable && template.layers.filter(l => l.id === selected).map(l => <Rect key={`selection-${l.id}`} x={l.x} y={l.y} width={l.width} height={l.height} stroke="#63a9ff" strokeWidth={2} dash={[8, 5]} listening={false} />)}
    </Layer>
  </Stage>;
  return <div ref={container} className="w-full overflow-hidden rounded-xl border border-white/20" aria-label={editable ? 'Template canvas' : 'Approved Summit ticket'}>
    {editable ? <TransformWrapper minScale={0.4} maxScale={4} wheel={{ step: 0.06 }} panning={{ disabled: true }} doubleClick={{ disabled: true }}>
      {({ zoomIn, zoomOut, resetTransform }) => <>
        <div className="flex gap-3 bg-white/10 p-2 text-sm"><button type="button" onClick={() => zoomOut()}>Zoom out</button><button type="button" onClick={() => zoomIn()}>Zoom in</button><button type="button" onClick={() => resetTransform()}>Fit</button><span>Wheel or pinch to zoom · drag a layer to move it</span></div>
        <TransformComponent wrapperStyle={{ width: '100%' }}>{draw}</TransformComponent>
      </>}
    </TransformWrapper> : draw}
  </div>;
}