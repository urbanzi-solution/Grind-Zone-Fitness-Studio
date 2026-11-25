const fs = require('fs');
const path = require('path');

const root = 'd:\\codes\\Grind Zone Fitness Studio';
const exclude = new Set(['.git', '.next', 'node_modules', 'tree.txt', 'gen_tree_temp.js']);

function buildTree(dir, prefix) {
  let lines = [];
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch (e) { return lines; }
  entries = entries.filter(e => !exclude.has(e));
  // Sort: directories first (alphabetically), then files (alphabetically)
  entries.sort((a, b) => {
    const aPath = path.join(dir, a);
    const bPath = path.join(dir, b);
    let aIsDir = false, bIsDir = false;
    try { aIsDir = fs.statSync(aPath).isDirectory(); } catch (e) { }
    try { bIsDir = fs.statSync(bPath).isDirectory(); } catch (e) { }
    if (aIsDir && !bIsDir) return -1;
    if (!aIsDir && bIsDir) return 1;
    return a.toLowerCase().localeCompare(b.toLowerCase());
  });
  entries.forEach((entry, i) => {
    const fullPath = path.join(dir, entry);
    const isLast = i === entries.length - 1;
    const connector = isLast ? '└── ' : '├── ';
    lines.push(prefix + connector + entry);
    let isDir = false;
    try { isDir = fs.statSync(fullPath).isDirectory(); } catch (e) { }
    if (isDir) {
      const ext = isLast ? '    ' : '│   ';
      lines = lines.concat(buildTree(fullPath, prefix + ext));
    }
  });
  return lines;
}

const tree = ['Grind Zone Fitness Studio'].concat(buildTree(root, ''));
const output = tree.join('\n');
fs.writeFileSync(path.join(root, 'tree.txt'), output, 'utf8');
console.log('Done. Total lines:', tree.length);
