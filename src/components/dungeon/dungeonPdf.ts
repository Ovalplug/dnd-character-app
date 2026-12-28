import { Capacitor } from '@capacitor/core';
import { jsPDF } from 'jspdf';
import { DOOR_INFO, doorWall, roomDoors } from './doors';
import { encounterToText, trapToText, treasureToText } from './dungeonText';
import { cellKey } from './dungeonLayout';
import { containsCell, floorCells, labelPoint, pillarPoints } from './roomShapes';
import { getTheme } from './themes';
import type { AreaContent, DoorKind, Dungeon } from '../../types';

export type PdfContent = 'map' | 'notes' | 'both';
export type PdfOptions = {
  content: PdfContent;
  /** Leaves secrets, traps and other DM information off the map. */
  playerMap: boolean;
};

const MARGIN = 36;
const PAGE = 'a4';

const DOOR_CODES: Partial<Record<DoorKind, string>> = {
  curtain: 'C',
  iron: 'I',
  stone: 'T',
  portcullis: 'P',
  barred: 'B',
  locked: 'L',
  stuck: 'K',
  arcane: 'A',
  secret: 'S',
};

/** The built-in PDF fonts only cover Windows-1252. */
const clean = (text: string): string =>
  text
    .replace(/→/g, '->')
    .replace(/−/g, '-')
    .replace(/\r/g, '')
    .replace(/\t/g, ' ')
    .replace(/[^\n\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '?');

const pageSize = (doc: jsPDF) => ({
  width: doc.internal.pageSize.getWidth(),
  height: doc.internal.pageSize.getHeight(),
});

function drawMap(doc: jsPDF, dungeon: Dungeon, playerMap: boolean) {
  const page = pageSize(doc);
  const top = MARGIN + 28;
  const legendHeight = 40;
  const size = Math.min(
    (page.width - MARGIN * 2) / dungeon.width,
    (page.height - top - MARGIN - legendHeight) / dungeon.height
  );
  const left = (page.width - dungeon.width * size) / 2;
  const px = (x: number) => left + x * size;
  const py = (y: number) => top + y * size;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0);
  doc.text(clean(dungeon.name), page.width / 2, MARGIN + 12, { align: 'center' });

  const corridors = playerMap
    ? dungeon.corridors.filter(corridor => corridor.door !== 'secret')
    : dungeon.corridors;

  // Grey levels and pale fills keep the map readable and cheap to print.
  const floor = new Set(corridors.flatMap(corridor => corridor.cells.map(c => cellKey(...c))));
  doc.setFillColor(214, 214, 214);
  corridors.forEach(corridor =>
    corridor.cells.forEach(([x, y]) => doc.rect(px(x), py(y), size, size, 'F'))
  );
  doc.setDrawColor(90);
  doc.setLineWidth(Math.max(0.4, size * 0.08));
  const inRoom = (x: number, y: number) => dungeon.rooms.some(room => containsCell(room, x, y));
  const open = (x: number, y: number) => floor.has(cellKey(x, y)) || inRoom(x, y);
  for (const corridor of corridors) {
    for (const [x, y] of corridor.cells) {
      if (!open(x, y - 1)) doc.line(px(x), py(y), px(x + 1), py(y));
      if (!open(x, y + 1)) doc.line(px(x), py(y + 1), px(x + 1), py(y + 1));
      if (!open(x - 1, y)) doc.line(px(x), py(y), px(x), py(y + 1));
      if (!open(x + 1, y)) doc.line(px(x + 1), py(y), px(x + 1), py(y + 1));
    }
  }

  for (const room of dungeon.rooms) {
    const cells = floorCells(room);
    doc.setFillColor(246, 240, 226);
    cells.forEach(([x, y]) => doc.rect(px(x), py(y), size, size, 'F'));
    doc.setDrawColor(0);
    doc.setLineWidth(Math.max(0.8, size * 0.14));
    for (const [x, y] of cells) {
      if (!containsCell(room, x, y - 1)) doc.line(px(x), py(y), px(x + 1), py(y));
      if (!containsCell(room, x, y + 1)) doc.line(px(x), py(y + 1), px(x + 1), py(y + 1));
      if (!containsCell(room, x - 1, y)) doc.line(px(x), py(y), px(x), py(y + 1));
      if (!containsCell(room, x + 1, y)) doc.line(px(x + 1), py(y), px(x + 1), py(y + 1));
    }
    doc.setFillColor(90, 90, 90);
    pillarPoints(room).forEach(([x, y]) => doc.circle(px(x), py(y), size * 0.28, 'F'));
  }

  const rooms = new Map(dungeon.rooms.map(room => [room.id, room]));
  const used = new Set<DoorKind>();
  doc.setFont('helvetica', 'bold');
  for (const corridor of corridors) {
    const ends = [
      { room: rooms.get(corridor.from), cell: corridor.cells[0] },
      { room: rooms.get(corridor.to), cell: corridor.cells[corridor.cells.length - 1] },
    ];
    for (const { room, cell } of ends) {
      if (!room || !cell) continue;
      const [x, y] = cell;
      const wall = doorWall(cell, room);
      const upright = wall === 'east' || wall === 'west';
      const edgeX = px(wall === 'east' ? x : wall === 'west' ? x + 1 : x + 0.5);
      const edgeY = py(wall === 'south' ? y : wall === 'north' ? y + 1 : y + 0.5);
      const thin = size * 0.3;
      const long = size * 0.8;
      const width = upright ? thin : long;
      const height = upright ? long : thin;
      doc.setLineWidth(0.6);
      doc.setDrawColor(0);
      if (corridor.door === 'open') {
        // Break the wall line where there is a doorway.
        doc.setFillColor(214, 214, 214);
        doc.rect(edgeX - width / 2, edgeY - height / 2, width, height, 'F');
        continue;
      }
      const blocked = !playerMap && DOOR_INFO[corridor.door].action;
      const shade = blocked ? 0 : 255;
      doc.setFillColor(shade, shade, shade);
      doc.rect(edgeX - width / 2, edgeY - height / 2, width, height, 'FD');
      const code = DOOR_CODES[corridor.door];
      if (playerMap || !code) continue;
      used.add(corridor.door);
      doc.setFontSize(Math.max(4, size * 0.75));
      doc.text(code, px(x + 0.5), py(y + 0.5), { align: 'center', baseline: 'middle' });
    }
  }

  const markers = (area: AreaContent) =>
    [area.encounter ? 'E' : '', area.trap ? 'T' : '', area.treasure ? '$' : '']
      .filter(Boolean)
      .join(' ');
  for (const room of dungeon.rooms) {
    const label = labelPoint(room);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(Math.max(5, Math.min(14, size * 1.1)));
    doc.text(String(room.number), px(label.x), py(label.y), {
      align: 'center',
      baseline: 'middle',
    });
    const text = playerMap ? '' : markers(room);
    if (!text) continue;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(Math.max(4, Math.min(10, size * 0.75)));
    doc.text(text, px(label.x), py(label.y + 1), { align: 'center', baseline: 'middle' });
  }
  if (!playerMap) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(Math.max(4, Math.min(10, size * 0.75)));
    for (const corridor of corridors) {
      const cell = corridor.cells[Math.floor(corridor.cells.length / 2)];
      const text = markers(corridor);
      if (!cell || !text) continue;
      doc.text(text, px(cell[0] + 0.5), py(cell[1] + 0.5), {
        align: 'center',
        baseline: 'middle',
      });
    }
  }

  const legend = ['1 square = 5 ft'];
  if (!playerMap) {
    legend.push('E encounter', 'T trap', '$ treasure');
    used.forEach(kind => legend.push(`${DOOR_CODES[kind]} ${kind} door`));
    legend.push('black door = needs a check or a key');
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    doc.splitTextToSize(legend.join('  ·  '), page.width - MARGIN * 2),
    page.width / 2,
    page.height - MARGIN - 14,
    { align: 'center' }
  );
}

type TextStyle = { size?: number; style?: 'normal' | 'bold' | 'italic'; indent?: number };

/** Flows wrapped text down the page, starting new pages as needed. */
function writer(doc: jsPDF) {
  let y = MARGIN;
  const room = (height: number) => {
    if (y + height <= pageSize(doc).height - MARGIN - 12) return;
    doc.addPage(PAGE, 'portrait');
    y = MARGIN;
  };
  const text = (value: string, { size = 10, style = 'normal', indent = 0 }: TextStyle = {}) => {
    if (!value.trim()) return;
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    const width = pageSize(doc).width - MARGIN * 2 - indent;
    const lines: string[] = doc.splitTextToSize(clean(value), width);
    for (const line of lines) {
      room(size * 1.3);
      doc.text(line, MARGIN + indent, y + size);
      y += size * 1.3;
    }
    y += 4;
  };
  const heading = (value: string, size = 14) => {
    y += size * 0.6;
    // Keep a heading with the start of what follows it.
    room(size * 1.3 + 40);
    text(value, { size, style: 'bold' });
  };
  return { text, heading };
}

function writeContent(out: ReturnType<typeof writer>, content: AreaContent) {
  const part = (title: string, body: string) => {
    out.text(title, { style: 'bold' });
    out.text(body, { indent: 10 });
  };
  if (content.encounter) part('Encounter', encounterToText(content.encounter));
  if (content.trap) part('Trap', trapToText(content.trap));
  if (content.treasure) part('Treasure', treasureToText(content.treasure));
}

function writeNotes(doc: jsPDF, dungeon: Dungeon) {
  const out = writer(doc);
  const { overview, options } = dungeon;
  const number = new Map(dungeon.rooms.map(room => [room.id, room.number]));

  out.heading(dungeon.name, 20);
  out.text(
    `${getTheme(dungeon.theme).label} for ${options.partySize} characters of level ${
      options.partyLevel
    }`,
    { style: 'italic' }
  );
  out.text(`Hook: ${overview.hook}`);
  out.text(`History: ${overview.history}`);
  out.text(overview.atmosphere);

  if (overview.wandering.length) {
    out.heading(`Wandering monsters (d${overview.wandering.length})`);
    overview.wandering.forEach((encounter, index) => {
      out.text(`${index + 1}.`, { style: 'bold' });
      out.text(encounterToText(encounter), { indent: 10 });
    });
  }

  out.heading('Rooms', 16);
  for (const room of dungeon.rooms) {
    out.heading(`${room.number}. ${room.name}`, 12);
    out.text(`${room.purpose} · ${room.width * 5} × ${room.height * 5} ft`, { size: 9 });
    out.text(room.description, { style: 'italic' });
    out.text(
      room.features
        .split('\n')
        .filter(line => line.trim())
        .map(line => `• ${line}`)
        .join('\n')
    );
    if (room.special) out.text(`Puzzle or oddity: ${room.special}`);
    if (room.notes) out.text(`DM notes: ${room.notes}`);
    const doors = roomDoors(dungeon, room.id);
    if (doors.length) {
      out.text('Doors', { style: 'bold' });
      for (const { letter, wall, corridor, other } of doors) {
        out.text(
          `${letter}${wall ? ` (${wall} wall)` : ''}: ${corridor.door} to room ${other.number}. ${
            DOOR_INFO[corridor.door].summary
          }`,
          { indent: 10 }
        );
      }
    }
    writeContent(out, room);
  }

  if (dungeon.corridors.length) out.heading('Corridors', 16);
  for (const corridor of dungeon.corridors) {
    out.heading(`Room ${number.get(corridor.from)} to room ${number.get(corridor.to)}`, 12);
    out.text(corridor.description, { style: 'italic' });
    out.text(`Door: ${corridor.door}`);
    if (corridor.notes) out.text(`DM notes: ${corridor.notes}`);
    writeContent(out, corridor);
  }
}

export function buildDungeonPdf(dungeon: Dungeon, { content, playerMap }: PdfOptions): jsPDF {
  const wide = content !== 'notes' && dungeon.width >= dungeon.height;
  const doc = new jsPDF({
    unit: 'pt',
    format: PAGE,
    orientation: wide ? 'landscape' : 'portrait',
  });
  if (content !== 'notes') drawMap(doc, dungeon, playerMap);
  if (content === 'both') doc.addPage(PAGE, 'portrait');
  if (content !== 'map') writeNotes(doc, dungeon);

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    const { width, height } = pageSize(doc);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0);
    doc.text(`${page} / ${pages}`, width - MARGIN, height - MARGIN / 2, { align: 'right' });
  }
  return doc;
}

export function pdfFileName(dungeon: Dungeon, { content, playerMap }: PdfOptions): string {
  const slug = dungeon.name
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const part =
    content === 'notes'
      ? 'notes'
      : content === 'map'
      ? 'map'
      : playerMap
      ? 'map-and-notes'
      : 'full';
  return `${slug || 'dungeon'}-${playerMap && content === 'map' ? 'player-map' : part}.pdf`;
}

/** Downloads in the browser. The Android app has no downloads, so it offers to share the file. */
export async function savePdf(doc: jsPDF, filename: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    doc.save(filename);
    return;
  }
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const data = doc.output('datauristring').split(',')[1]!;
  const { uri } = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
  try {
    await Share.share({ title: filename, files: [uri] });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if (!String((error as Error)?.message).includes('cancel')) throw error;
  }
}
