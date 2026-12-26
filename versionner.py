# Ajoute ?v=<version> à tous les imports JS et au script principal, pour que
# les navigateurs (Safari surtout) rechargent bien les fichiers après une mise à jour.
import re, glob, sys, time
v = sys.argv[1] if len(sys.argv) > 1 else time.strftime("%Y%m%d%H%M")
for f in glob.glob("js/*.js"):
    s = open(f).read()
    s2 = re.sub(r'''(from\s+["']\./[\w\-./]+?\.(?:js|mjs))(\?v=[\w]+)?(["'])''', rf'\1?v={v}\3', s)
    s2 = re.sub(r'''(import\(\s*["']\./[\w\-./]+?\.(?:js|mjs))(\?v=[\w]+)?(["'])''', rf'\1?v={v}\3', s2)
    if s2 != s: open(f, "w").write(s2)
h = open("index.html").read()
h = re.sub(r'(src="js/app\.js)(\?v=[\w]+)?(")', rf'\1?v={v}\3', h)
h = re.sub(r'(href="css/style\.css)(\?v=[\w]+)?(")', rf'\1?v={v}\3', h)
open("index.html", "w").write(h)
print("version", v)
