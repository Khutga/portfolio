"""Mirror the exact ES-module trees the site needs into ./vendor so the site no
longer depends on unpkg/esm.sh at runtime. Relative imports are followed
recursively; bare specifiers ('three') are left alone and resolved by the
import map in index.html."""
import os
import re
import sys
import urllib.request

UA = {'User-Agent': 'vendor-fetch/1.0'}


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


SPEC = re.compile(r"""(?:from|import)\s*['"]([^'"]+)['"]""")

JOBS = [
    ('https://unpkg.com/three@0.172.0/', 'vendor/three/', [
        'build/three.module.js',
        'examples/jsm/loaders/GLTFLoader.js',
        'examples/jsm/loaders/DRACOLoader.js',
        'examples/jsm/controls/OrbitControls.js',
        'examples/jsm/environments/RoomEnvironment.js',
    ]),
    ('https://unpkg.com/gsap@3.15.1/', 'vendor/gsap/', ['index.js']),
]

BINARIES = [
    ('https://unpkg.com/three@0.172.0/examples/jsm/libs/draco/gltf/draco_decoder.wasm',
     'vendor/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm'),
    ('https://unpkg.com/three@0.172.0/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js',
     'vendor/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js'),
]

for base, outroot, seeds in JOBS:
    queue = list(seeds)
    seen = set()
    while queue:
        rel = queue.pop(0)
        if rel in seen:
            continue
        seen.add(rel)
        url = base + rel
        try:
            data = fetch(url)
        except Exception as e:
            print('FAIL', url, e)
            sys.exit(1)
        dest = os.path.join(outroot, rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'wb') as f:
            f.write(data)
        text = data.decode('utf-8', 'replace')
        for spec in SPEC.findall(text):
            if spec.startswith('./') or spec.startswith('../'):
                nxt = os.path.normpath(os.path.join(os.path.dirname(rel), spec)).replace('\\', '/')
                if nxt not in seen:
                    queue.append(nxt)
        print(f'{len(data)//1024:>5} KB  {rel}')

for url, dest in BINARIES:
    data = fetch(url)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, 'wb') as f:
        f.write(data)
    print(f'{len(data)//1024:>5} KB  {dest}')

total = 0
for root, _, files in os.walk('vendor'):
    for fn in files:
        total += os.path.getsize(os.path.join(root, fn))
print(f'TOTAL vendor: {total/1048576:.2f} MB')
