import { createSocket } from "node:dgram";
import { networkInterfaces } from "node:os";

const SERVICE = "_home-assistant._tcp.local";
const MULTICAST = "224.0.0.251";

export function lanInterfaces() {
  return Object.values(networkInterfaces()).flat().filter(entry =>
    entry.family === "IPv4" && !entry.internal && isPrivateIPv4(entry.address));
}

export function isPrivateIPv4(address) {
  const [first, second] = address.split(".").map(Number);
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

export async function discoverHomeAssistants(interfaces = lanInterfaces(), duration = 2000) {
  const groups = await Promise.all(interfaces.map(({ address }) => queryInterface(address, duration)));
  return groups.flat();
}

function queryInterface(address, duration) {
  return new Promise(resolve => {
    const socket = createSocket("udp4");
    const records = [];
    let resend;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      clearTimeout(resend);
      socket.close();
      resolve(discoveredServers(records));
    };
    const timeout = setTimeout(finish, duration);
    socket.once("error", finish);
    socket.on("message", (packet, peer) => {
      if (peer.port !== 5353 || records.length >= 1024) return;
      try {
        records.push(...readRecords(packet));
      } catch {
        // Ignore malformed multicast traffic.
      }
    });
    // A query from an ephemeral source port requests a unicast DNS-SD reply.
    socket.bind(0, address, () => {
      try {
        socket.setMulticastInterface(address);
      } catch {
        finish();
        return;
      }
      const question = Buffer.concat([
        Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]),
        ...SERVICE.split(".").map(label => Buffer.concat([Buffer.from([label.length]), Buffer.from(label)])),
        Buffer.from([0, 0, 12, 0, 1]),
      ]);
      const send = () => socket.send(question, 5353, MULTICAST);
      send();
      resend = setTimeout(send, Math.floor(duration / 2));
    });
  });
}

function readName(packet, offset) {
  let next;
  const labels = [];
  for (let steps = 0; steps < 128; steps++) {
    const length = packet.readUInt8(offset++);
    if (length === 0) return { name: labels.join(".").toLowerCase(), next: next ?? offset };
    if ((length & 0xc0) === 0xc0) {
      next ??= offset + 1;
      offset = ((length & 0x3f) << 8) | packet.readUInt8(offset);
      continue;
    }
    if (length > 63 || offset + length > packet.length) break;
    labels.push(packet.toString("utf8", offset, offset + length));
    offset += length;
  }
  throw new Error("Invalid DNS name");
}

export function readRecords(packet) {
  if (!(packet.readUInt16BE(2) & 0x8000)) return [];
  let offset = 12;
  for (let i = 0; i < packet.readUInt16BE(4); i++) offset = readName(packet, offset).next + 4;
  const count = packet.readUInt16BE(6) + packet.readUInt16BE(8) + packet.readUInt16BE(10);
  const records = [];
  for (let i = 0; i < count; i++) {
    const { name, next } = readName(packet, offset);
    const type = packet.readUInt16BE(next);
    const start = next + 10;
    offset = start + packet.readUInt16BE(next + 8);
    if (offset > packet.length) throw new Error("Invalid DNS record length");
    if (packet.readUInt32BE(next + 4) === 0) continue;
    if (type === 12) records.push({ name, type, target: readName(packet, start).name });
    if (type === 33 && offset - start >= 7) {
      records.push({ name, type, port: packet.readUInt16BE(start + 4), target: readName(packet, start + 6).name });
    }
    if (type === 1 && offset - start === 4) records.push({ name, type, address: packet.subarray(start, offset).join(".") });
    if (type === 16) {
      const values = new Map();
      for (let cursor = start; cursor < offset;) {
        const end = cursor + 1 + packet[cursor];
        if (end > offset) throw new Error("Invalid DNS TXT record");
        const value = packet.toString("utf8", cursor + 1, end);
        const separator = value.indexOf("=");
        if (separator > 0) values.set(value.slice(0, separator), value.slice(separator + 1));
        cursor = end;
      }
      records.push({ name, type, values });
    }
  }
  return records;
}

export function discoveredServers(records) {
  const instances = new Set(records.filter(record => record.type === 12 && record.name === SERVICE).map(({ target }) => target));
  const servers = [];
  for (const name of instances) {
    const txt = records.find(record => record.type === 16 && record.name === name)?.values;
    const service = records.find(record => record.type === 33 && record.name === name);
    const address = records.find(record => record.type === 1 && record.name === service?.target && isPrivateIPv4(record.address))?.address;
    const advertised = txt?.get("internal_url");
    const fallback = service?.port && service?.target && `http://${address || service.target}:${service.port}`;
    // Let phones reach an HTTP mDNS service even when their hostname resolution differs from the Bot's.
    const useIP = Boolean(address && fallback && /^http:\/\/[^/:]+\.local(?::\d+)?\/?$/i.test(advertised || ""));
    const displayName = txt?.get("location_name") || name.slice(0, -(SERVICE.length + 1));
    if (advertised || fallback) servers.push({
      name: displayName,
      url: useIP ? fallback : advertised || fallback,
      ...(advertised && fallback && !advertised.startsWith("https:") ? { fallbackUrl: useIP ? advertised : fallback } : {}),
    });
  }
  return servers;
}
