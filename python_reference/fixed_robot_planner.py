import heapq
import math
import random
import pygame

pygame.init()

ROWS = 30
SIZE = 720
CELL = SIZE // ROWS
FPS = 60

WIN = pygame.display.set_mode((SIZE, SIZE))
pygame.display.set_caption("Fixed Robot Planner (Reference)")
FONT = pygame.font.SysFont("Segoe UI", 16)

COLORS = {
    "empty": (236, 244, 252),
    "wall": (28, 44, 67),
    "weight": (164, 110, 255),
    "start": (49, 201, 133),
    "end": (255, 98, 98),
    "open": (87, 171, 255),
    "closed": (155, 171, 191),
    "path": (250, 205, 74),
}


class Node:
    def __init__(self, r, c):
        self.r = r
        self.c = c
        self.kind = "empty"
        self.weight = 1

    def set_kind(self, kind):
        self.kind = kind
        self.weight = 5 if kind == "weight" else 1

    def walkable(self):
        return self.kind != "wall"


def make_grid():
    return [[Node(r, c) for c in range(ROWS)] for r in range(ROWS)]


def h(a, b, diagonal):
    dr = abs(a.r - b.r)
    dc = abs(a.c - b.c)
    return max(dr, dc) if diagonal else dr + dc


def moves(diagonal):
    m = [(1, 0), (-1, 0), (0, 1), (0, -1)]
    if diagonal:
        m += [(1, 1), (1, -1), (-1, 1), (-1, -1)]
    return m


def neighbors(node, grid, diagonal):
    for dr, dc in moves(diagonal):
        rr = node.r + dr
        cc = node.c + dc
        if 0 <= rr < ROWS and 0 <= cc < ROWS:
            nxt = grid[rr][cc]
            if nxt.walkable():
                step = 1.4142 if dr and dc else 1.0
                yield nxt, step * nxt.weight


def clear_marks(grid, start, end):
    for row in grid:
        for n in row:
            if n not in (start, end) and n.kind in ("open", "closed", "path"):
                n.set_kind("empty")


def find_path(grid, start, end, diagonal):
    heap = []
    count = 0
    heapq.heappush(heap, (0, count, start))

    came = {}
    g = {n: float("inf") for row in grid for n in row}
    g[start] = 0
    open_set = {start}
    expanded = 0

    while heap:
        _, _, cur = heapq.heappop(heap)
        if cur not in open_set:
            continue
        open_set.remove(cur)
        expanded += 1

        if cur == end:
            path = []
            while cur in came:
                path.append(cur)
                cur = came[cur]
            path.reverse()
            return True, path, g[end], expanded

        if cur not in (start, end):
            cur.set_kind("closed")

        for nxt, cost in neighbors(cur, grid, diagonal):
            tmp = g[cur] + cost
            if tmp < g[nxt]:
                came[nxt] = cur
                g[nxt] = tmp
                count += 1
                heapq.heappush(heap, (tmp + h(nxt, end, diagonal), count, nxt))
                open_set.add(nxt)
                if nxt not in (start, end):
                    nxt.set_kind("open")

    return False, [], 0.0, expanded


def random_scene(grid):
    for row in grid:
        for n in row:
            roll = random.random()
            if roll < 0.2:
                n.set_kind("wall")
            elif roll < 0.3:
                n.set_kind("weight")
            else:
                n.set_kind("empty")


def draw(grid, status):
    WIN.fill((10, 21, 37))

    for row in grid:
        for n in row:
            x = n.c * CELL
            y = n.r * CELL
            pygame.draw.rect(WIN, COLORS[n.kind], (x + 1, y + 1, CELL - 2, CELL - 2), border_radius=4)

    for i in range(ROWS + 1):
        x = i * CELL
        pygame.draw.line(WIN, (166, 187, 211), (x, 0), (x, SIZE), 1)
        pygame.draw.line(WIN, (166, 187, 211), (0, x), (SIZE, x), 1)

    WIN.blit(FONT.render(status, True, (238, 244, 255)), (12, 10))
    pygame.display.flip()


def node_at(pos, grid):
    x, y = pos
    if x >= SIZE or y >= SIZE:
        return None
    return grid[y // CELL][x // CELL]


def main():
    grid = make_grid()
    start = None
    end = None
    running = True
    diagonal = False
    status = "LMB: place start/end/walls. RMB erase. SPACE solve"

    clock = pygame.time.Clock()

    while running:
        dt = clock.tick(FPS)
        _ = dt

        for ev in pygame.event.get():
            if ev.type == pygame.QUIT:
                running = False
            elif ev.type == pygame.KEYDOWN:
                if ev.key == pygame.K_c:
                    grid = make_grid()
                    start = None
                    end = None
                    status = "Grid cleared"
                elif ev.key == pygame.K_r:
                    grid = make_grid()
                    random_scene(grid)
                    start = grid[1][1]
                    end = grid[ROWS - 2][ROWS - 2]
                    start.set_kind("start")
                    end.set_kind("end")
                    status = "Random scene generated"
                elif ev.key == pygame.K_d:
                    diagonal = not diagonal
                    status = f"Diagonal {'ON' if diagonal else 'OFF'}"
                elif ev.key == pygame.K_SPACE:
                    if not start or not end:
                        status = "Set start and end first"
                    else:
                        clear_marks(grid, start, end)
                        ok, path, cost, expanded = find_path(grid, start, end, diagonal)
                        if ok:
                            for n in path:
                                if n not in (start, end):
                                    n.set_kind("path")
                            status = f"Solved: steps={len(path)} cost={cost:.2f} expanded={expanded}"
                        else:
                            status = f"No path found. expanded={expanded}"

            if pygame.mouse.get_pressed()[0]:
                n = node_at(pygame.mouse.get_pos(), grid)
                if n:
                    if start is None:
                        start = n
                        n.set_kind("start")
                    elif end is None and n != start:
                        end = n
                        n.set_kind("end")
                    elif n not in (start, end):
                        n.set_kind("wall")

            if pygame.mouse.get_pressed()[2]:
                n = node_at(pygame.mouse.get_pos(), grid)
                if n:
                    if n == start:
                        start = None
                    if n == end:
                        end = None
                    n.set_kind("empty")

        draw(grid, status)

    pygame.quit()


if __name__ == "__main__":
    main()
