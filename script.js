document.addEventListener('DOMContentLoaded', () => {
  // DOM 元素
  const mazeContainer = document.getElementById('maze-container');
  const generateMazeBtn = document.getElementById('generate-maze');
  const solveMazeBtn = document.getElementById('solve-maze');
  const resetMazeBtn = document.getElementById('reset-maze');
  const moveCount = document.getElementById('move-count');
  const timeCount = document.getElementById('time-count');
  const gameMessage = document.getElementById('game-message');
  const mazeSizeSelect = document.getElementById('maze-size');
  const mazeDifficultySelect = document.getElementById('maze-difficulty');
  const obstacleDensitySelect = document.getElementById('obstacle-density');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  const helpBtn = document.getElementById('help-btn');
  const helpModal = document.getElementById('help-modal');
  const closeHelpBtn = document.getElementById('close-help');
  const gotItHelpBtn = document.getElementById('got-it-help');
  const themeToggle = document.getElementById('theme-toggle');

  // 游戏状态
  let maze = null;
  let size = parseInt(mazeSizeSelect.value);
  let start = null;
  let end = null;
  let playerPosition = null;
  let moves = 0;
  let gameTimer = null;
  let seconds = 0;
  let isSolving = false;
  let isGameOver = false;
  let isDarkMode = false;
  let solutionPath = [];
  let currentPathIndex = 0;

  // 初始化迷宫
  function initializeMaze(size = 10) {
    mazeContainer.innerHTML = '';
    // 使用内联样式代替Tailwind的grid类
    mazeContainer.style.display = 'grid';
    mazeContainer.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    mazeContainer.style.gap = '1px';

    // 初始化迷宫数据结构
    maze = Array(size).fill().map(() => Array(size).fill(1)); // 1 = wall, 0 = path
    start = { x: 0, y: 0 };
    end = { x: size - 1, y: size - 1 };
    playerPosition = { ...start };

    // 生成迷宫
    generateMaze();

    // 添加障碍物
    addObstacles();

    // 绘制初始迷宫
    drawMaze();

    // 更新状态
    moves = 0;
    seconds = 0;
    isSolving = false;
    isGameOver = false;
    moveCount.textContent = '0';
    timeCount.textContent = '00:00';
    gameMessage.textContent = 'Ready to play!';

    // 添加键盘事件监听
    window.addEventListener('keydown', handleKeyPress);
  }

  // 生成迷宫 - 使用递归回溯算法
  function generateMaze() {
    // 从起点开始
    const stack = [start];
    maze[start.x][start.y] = 0; // 标记为可走

    while (stack.length > 0) {
      const current = stack.pop();
      // 获取周围可探索的邻居
      const neighbors = getNeighbors(current);

      if (neighbors.length > 0) {
        // 将当前单元格放回栈中，以便可以再探
        stack.push(current);

        // 随机选择一个邻居
        const randomIndex = Math.floor(Math.random() * neighbors.length);
        const next = neighbors[randomIndex];

        // 移除两个单元格之间的墙
        removeWall(current, next);

        // 标记下一个单元格为可走并添加到栈中
        maze[next.x][next.y] = 0;
        stack.push(next);
      }
    }

    // 随机设置终点位置（确保不在起点且是可通行的路径）
    let attempts = 0;
    do {
      end.x = Math.floor(Math.random() * size);
      end.y = Math.floor(Math.random() * size);
      attempts++;
      
      // 确保终点不是起点，且是可通行的路径
      if (maze[end.x][end.y] === 0 && 
          (end.x !== start.x || end.y !== start.y)) {
        break;
      }
      
      // 如果尝试多次仍未找到合适位置，强制设置一个位置
      if (attempts > 100) {
        // 从右下角区域找一个可通行的位置
        for (let i = size - 1; i >= 0; i--) {
          for (let j = size - 1; j >= 0; j--) {
            if (maze[i][j] === 0 && (i !== start.x || j !== start.y)) {
              end.x = i;
              end.y = j;
              break;
            }
          }
          if (end.x !== size - 1 || end.y !== size - 1) break;
        }
        break;
      }
    } while (true);
  }

  // 添加障碍物
  function addObstacles() {
    const obstacleDensity = parseInt(obstacleDensitySelect.value) / 100;
    const totalCells = size * size;
    let obstacleCount = Math.floor(totalCells * obstacleDensity);

    // 确保起点和终点不被障碍物覆盖
    const reservedPositions = [
      `${start.x},${start.y}`,
      `${end.x},${end.y}`
    ];

    // 根据迷宫大小调整最大障碍物数量，避免过多导致无法通关
    const maxObstacles = Math.floor(totalCells * 0.4); // 最多40%
    obstacleCount = Math.min(obstacleCount, maxObstacles);

    let placedObstacles = 0;
    let attempts = 0;
    const maxAttempts = obstacleCount * 3; // 防止无限循环

    while (placedObstacles < obstacleCount && attempts < maxAttempts) {
      const x = Math.floor(Math.random() * size);
      const y = Math.floor(Math.random() * size);
      const positionKey = `${x},${y}`;

      // 确保不在保留位置且当前是路径
      if (!reservedPositions.includes(positionKey) && maze[x][y] === 0) {
        // 临时放置障碍物
        maze[x][y] = 2;
        
        // 检查是否仍能从起点到达终点
        if (isPathAvailable()) {
          placedObstacles++;
        } else {
          // 如果会阻断路径，撤销放置
          maze[x][y] = 0;
        }
      }
      attempts++;
    }
  }

  // 检查从起点到终点是否存在可行路径
  function isPathAvailable() {
    const visited = Array(size).fill().map(() => Array(size).fill(false));
    const queue = [{x: start.x, y: start.y}];
    visited[start.x][start.y] = true;

    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    while (queue.length > 0) {
      const {x, y} = queue.shift();

      if (x === end.x && y === end.y) {
        return true; // 找到路径
      }

      for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;

        if (nx >= 0 && nx < size && ny >= 0 && ny < size && 
            !visited[nx][ny] && maze[nx][ny] !== 1 && maze[nx][ny] !== 2) {
          visited[nx][ny] = true;
          queue.push({x: nx, y: ny});
        }
      }
    }

    return false; // 没有找到路径
  }

  // 获取所有未访问的邻居
  function getNeighbors(cell) {
    const neighbors = [];

    // 上、下、左、右四个方向
    const directions = [
      { x: cell.x - 1, y: cell.y, wall: 'top' },
      { x: cell.x + 1, y: cell.y, wall: 'bottom' },
      { x: cell.x, y: cell.y - 1, wall: 'left' },
      { x: cell.x, y: cell.y + 1, wall: 'right' }
    ];

    directions.forEach(dir => {
      // 检查邻居是否在边界内且未被访问
      if (dir.x >= 0 && dir.x < size && dir.y >= 0 && dir.y < size && maze[dir.x][dir.y] === 1) {
        neighbors.push({ ...dir });
      }
    });

    return neighbors;
  }

  // 移除两个相邻单元格之间的墙
  function removeWall(a, b) {
    if (a.x < b.x) {  // a在b上面
      maze[a.x][a.y] &= ~(1 << 0); // 移除a的墙（bottom, 0b0001）
      maze[b.x][b.y] &= ~(1 << 1); // 移除b的墙（top, 0b0010）
    } else if (a.x > b.x) {  // a在b下面
      maze[a.x][a.y] &= ~(1 << 1); // 移除a的墙（top, 0b0010）
      maze[b.x][b.y] &= ~(1 << 0); // 移除b的墙（bottom, 0b0001）
    } else if (a.y < b.y) {  // a在b左边
      maze[a.x][a.y] &= ~(1 << 2); // 移除a的墙（right, 0b0100）
      maze[b.x][b.y] &= ~(1 << 3); // 移除b的墙（left, 0b1000）
    } else if (a.y > b.y) {  // a在b右边
      maze[a.x][a.y] &= ~(1 << 3); // 移除a的墙（left, 0b1000）
      maze[b.x][b.y] &= ~(1 << 2); // 移除b的墙（right, 0b0100）
    }
  }

  // 绘制迷宫
  function drawMaze() {
    mazeContainer.innerHTML = '';
    
    // 确保容器有正确的样式
    mazeContainer.style.display = 'grid';
    mazeContainer.style.gridTemplateColumns = `repeat(${size}, 30px)`;
    mazeContainer.style.gap = '1px';
    mazeContainer.style.justifyContent = 'center';

    for (let x = 0; x < size; x++) {
      for (let y = 0; y < size; y++) {
        const cell = document.createElement('div');
        cell.classList.add('maze-cell');
        cell.dataset.x = x;
        cell.dataset.y = y;

        // 设置单元格样式
        cell.style.width = '30px';
        cell.style.height = '30px';
        cell.style.display = 'flex';
        cell.style.alignItems = 'center';
        cell.style.justifyContent = 'center';
        cell.style.border = '1px solid #ccc';
        
        if (maze[x][y] === 1) {
          cell.style.backgroundColor = '#1E293B'; // 墙 - 深色
        } else if (maze[x][y] === 2) { // 障碍物
          cell.style.backgroundColor = '#EF4444'; // 红色
          cell.innerHTML = '<i class="fa fa-ban text-white" style="font-size: 12px;"></i>';
        } else {
          cell.style.backgroundColor = '#3B82F6'; // 路径 - 蓝色
        }

        // 标记起点和终点
        if (x === start.x && y === start.y) {
          cell.innerHTML = '<i class="fa fa-play text-white" style="font-size: 12px;"></i>';
          cell.style.backgroundColor = '#10B981'; // 起点 - 绿色
        } else if (x === end.x && y === end.y) {
          cell.innerHTML = '<i class="fa fa-star text-white" style="font-size: 12px;"></i>';
          cell.style.backgroundColor = '#F59E0B'; // 终点 - 黄色
        }

        // 标记玩家位置
        if (x === playerPosition.x && y === playerPosition.y) {
          const player = document.createElement('div');
          player.style.width = '20px';
          player.style.height = '20px';
          player.style.backgroundColor = '#F59E0B'; // 玩家 - 橙色
          player.style.borderRadius = '50%';
          player.style.display = 'flex';
          player.style.alignItems = 'center';
          player.style.justifyContent = 'center';
          player.innerHTML = '<i class="fa fa-user text-white" style="font-size: 10px;"></i>';
          cell.appendChild(player);
        }

        mazeContainer.appendChild(cell);
      }
    }
  }

  // 处理键盘事件
  function handleKeyPress(e) {
    if (isGameOver || isSolving) return;

    // 开始计时（如果尚未开始）
    if (!gameTimer) {
      startTimer();
    }

    let newX = playerPosition.x;
    let newY = playerPosition.y;

    // 根据按键更新位置
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        newX--;
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        newX++;
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        newY--;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        newY++;
        break;
      default:
        return;
    }

    // 尝试移动玩家
    if (movePlayer(newX, newY)) {
      moves++;
      moveCount.textContent = moves;
      drawMaze();
      checkWin();
    }
  }

  // 移动玩家
  function movePlayer(newX, newY) {
    // 检查新位置是否在边界内
    if (newX < 0 || newX >= size || newY < 0 || newY >= size) {
      return false;
    }

    // 检查是否是有效路径（0 = path, 2 = obstacle）
    if (maze[newX][newY] === 1 || maze[newX][newY] === 2) {
      return false;
    }

    // 更新玩家位置
    playerPosition.x = newX;
    playerPosition.y = newY;
    return true;
  }

  // 检查是否获胜
  function checkWin() {
    if (playerPosition.x === end.x && playerPosition.y === end.y) {
      isGameOver = true;
      stopTimer();
      gameMessage.textContent = `Congratulations! You completed the maze in ${moves} moves and ${formatTime(seconds)}!`;
      gameMessage.classList.add('text-primary', 'font-medium');
      window.removeEventListener('keydown', handleKeyPress);
    }
  }

  // 开始计时器
  function startTimer() {
    seconds = 0;
    updateTimerDisplay();
    gameTimer = setInterval(() => {
      seconds++;
      updateTimerDisplay();
    }, 1000);
  }

  // 停止计时器
  function stopTimer() {
    clearInterval(gameTimer);
    gameTimer = null;
  }

  // 更新计时器显示
  function updateTimerDisplay() {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timeCount.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  // 格式化时间
  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  // 解决迷宫
  function solveMaze() {
    if (isSolving || isGameOver) return;

    isSolving = true;
    solutionPath = [];
    currentPathIndex = 0;

    // 使用BFS寻找路径（避开墙壁和障碍物）
    const visited = Array(size).fill().map(() => Array(size).fill(false));
    const queue = [[start.x, start.y]];
    visited[start.x][start.y] = true;
    const prev = new Map();

    while (queue.length > 0) {
      const [x, y] = queue.shift();

      if (x === end.x && y === end.y) {
        // 重建路径
        let current = [x, y];
        while (current) {
          solutionPath.unshift({ x: current[0], y: current[1] });
          current = prev.get(`${current[0]},${current[1]}`);
        }
        break;
      }

      // 检查四个方向
      const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;

        // 检查是否在边界内，未访问，且不是墙或障碍物
        if (nx >= 0 && nx < size && ny >= 0 && ny < size && 
            !visited[nx][ny] && maze[nx][ny] !== 1 && maze[nx][ny] !== 2) {
          visited[nx][ny] = true;
          queue.push([nx, ny]);
          prev.set(`${nx},${ny}`, [x, y]);
        }
      }
    }

    // 开始动画
    animateSolution();
  }

  // 动画展示解决方案
  function animateSolution() {
    if (currentPathIndex >= solutionPath.length) {
      isSolving = false;
      isGameOver = true;
      gameMessage.textContent = 'Maze solved!';
      gameMessage.classList.add('text-secondary', 'font-medium');
      return;
    }

    // 更新玩家位置
    playerPosition = { ...solutionPath[currentPathIndex] };
    currentPathIndex++;
    drawMaze();

    // 继续动画
    setTimeout(animateSolution, 100);
  }

  // 重置迷宫
  function resetMaze() {
    stopTimer();
    initializeMaze(size);
  }

  // 切换主题
  function toggleTheme() {
    isDarkMode = !isDarkMode;
    const body = document.body;

    if (isDarkMode) {
      body.classList.remove('from-slate-50', 'to-slate-100');
      body.classList.add('from-slate-900', 'to-slate-800');
      themeToggle.innerHTML = '<i class="fa fa-sun-o text-yellow-400"></i>';
    } else {
      body.classList.remove('from-slate-900', 'to-slate-800');
      body.classList.add('from-slate-50', 'to-slate-100');
      themeToggle.innerHTML = '<i class="fa fa-moon-o text-slate-600"></i>';
    }
  }

  // 事件监听器
  generateMazeBtn.addEventListener('click', () => {
    size = parseInt(mazeSizeSelect.value);
    initializeMaze(size);
  });

  solveMazeBtn.addEventListener('click', solveMaze);
  resetMazeBtn.addEventListener('click', resetMaze);
  themeToggle.addEventListener('click', toggleTheme);

  // 移动端菜单
  mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
  });

  // 帮助模态框
  helpBtn.addEventListener('click', () => {
    helpModal.classList.remove('hidden');
  });

  closeHelpBtn.addEventListener('click', () => {
    helpModal.classList.add('hidden');
  });

  gotItHelpBtn.addEventListener('click', () => {
    helpModal.classList.add('hidden');
  });

  // 点击模态框外部关闭
  helpModal.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      helpModal.classList.add('hidden');
    }
  });

  // 初始化游戏
  initializeMaze();
});