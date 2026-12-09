"""정답 표시 도구(label.html)용 작은 서버 — 영상 건너뛰기(Range 요청)가 되게

python3 -m http.server는 영상 중간으로 못 건너뜀 → 이걸로 띄움 (이 컴퓨터 안에서만, 127.0.0.1)
  python3 serve.py   →  http://localhost:8767/label.html?v=match3.mp4&name=match3h
"""
import http.server
import os
import re

PORT = 8767


class H(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        m = re.match(r'bytes=(\d*)-(\d*)', rng)
        size = os.path.getsize(path)
        a = int(m.group(1)) if m and m.group(1) else 0
        b = int(m.group(2)) if m and m.group(2) else size - 1
        b = min(b, size - 1)
        if a > b:
            self.send_error(416)
            return None
        f = open(path, 'rb')
        f.seek(a)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {a}-{b}/{size}')
        self.send_header('Content-Length', str(b - a + 1))
        self.send_header('Accept-Ranges', 'bytes')
        self.end_headers()
        self._left = b - a + 1
        return f

    def copyfile(self, src, dst):
        left = getattr(self, '_left', None)
        if left is None:
            return super().copyfile(src, dst)
        while left > 0:
            buf = src.read(min(1 << 20, left))
            if not buf:
                break
            try:
                dst.write(buf)
            except (BrokenPipeError, ConnectionResetError):
                break  # 건너뛰면 브라우저가 예전 요청을 끊음 — 정상
            left -= len(buf)

    def end_headers(self):
        if not self.headers.get('Range'):
            self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f'http://localhost:{PORT}/label.html?v=match3.mp4&name=match3h  (끄기: Ctrl+C)')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
