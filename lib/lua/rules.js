'use strict';

const RULES = [
  {
    id: 'loop-sin-yield',
    severity: 'error',
    test(l, c) {
      if (!/while\s+true\s+do/.test(l)) return false;
      const win = c.lines.slice(c.i, c.i + 14).join('\n');
      return !/task\.wait|:Wait\(|wait\(/.test(win);
    },
    message: 'Bucle `while true do` sin `task.wait()`: congela el cliente y el menú deja de responder.',
    fix: 'while task.wait(0.1) do\n    actualizar()\nend'
  },
  {
    id: 'wait-obsoleto',
    severity: 'warn',
    test(l) { return /(^|[^.\w])wait\s*\(/.test(l) && !/task\.wait/.test(l); },
    message: '`wait()` está obsoleto y su delta es impredecible.',
    fix: 'task.wait(0.1)'
  },
  {
    id: 'spawn-obsoleto',
    severity: 'warn',
    test(l) { return /(^|[^.\w])spawn\s*\(/.test(l); },
    message: '`spawn()` no espera al hilo y rompe el orden de ejecución.',
    fix: 'task.spawn(function()\n    trabajo()\nend)'
  },
  {
    id: 'delay-obsoleto',
    severity: 'warn',
    test(l) { return /(^|[^.\w])delay\s*\(/.test(l); },
    message: '`delay()` está obsoleto.',
    fix: 'task.delay(1, function()\n    accion()\nend)'
  },
  {
    id: 'while-wait',
    severity: 'warn',
    test(l) { return /while\s+wait\s*\(/.test(l); },
    message: '`while wait() do` pierde precisión.',
    fix: 'while task.wait(0.1) do'
  },
  {
    id: 'gui-sin-parent',
    severity: 'error',
    test(l, c) {
      if (!/Instance\.new\(\s*["']ScreenGui["']\s*\)/.test(l)) return false;
      const win = c.lines.slice(c.i, c.i + 8).join('\n');
      return !/\.Parent\s*=/.test(win);
    },
    message: 'ScreenGui creado sin asignar `.Parent`: la interfaz nunca aparece en pantalla.',
    fix: 'local gui = Instance.new("ScreenGui")\ngui.Parent = game.Players.LocalPlayer:WaitForChild("PlayerGui")'
  },
  {
    id: 'reset-on-spawn',
    severity: 'warn',
    test(l, c) {
      if (!/ScreenGui/.test(l)) return false;
      return !c.has(/ResetOnSpawn/);
    },
    message: 'Sin `ResetOnSpawn = false` el menú desaparece al morir o reaparecer.',
    fix: 'gui.ResetOnSpawn = false'
  },
  {
    id: 'ignore-inset',
    severity: 'info',
    test(l, c) {
      if (!/ScreenGui/.test(l)) return false;
      return !c.has(/IgnoreGuiInset/);
    },
    message: 'Falta `IgnoreGuiInset = true`; en móvil la barra superior tapa el menú.',
    fix: 'gui.IgnoreGuiInset = true'
  },
  {
    id: 'posicion-absoluta',
    severity: 'warn',
    test(l) { return /UDim2\.new\(\s*0\s*,/.test(l) && /\.(Position|Size)\s*=/.test(l); },
    message: 'Posición/tamaño en píxeles fijos: se descuadra en pantallas distintas.',
    fix: 'frame.Size = UDim2.fromScale(0.6, 0.5)\nframe.Position = UDim2.fromScale(0.2, 0.25)'
  },
  {
    id: 'sin-anchor',
    severity: 'info',
    test(l, c) {
      if (!/UDim2\.fromScale|UDim2\.new/.test(l)) return false;
      return !c.has(/AnchorPoint/);
    },
    message: 'Sin `AnchorPoint` el elemento crece hacia abajo y a la derecha.',
    fix: 'frame.AnchorPoint = Vector2.new(0.5, 0.5)'
  },
  {
    id: 'click-sin-connect',
    severity: 'error',
    test(l) { return /MouseButton1Click/.test(l) && !/:Connect/.test(l); },
    message: '`MouseButton1Click` sin `:Connect(...)`: el botón no hace nada.',
    fix: 'boton.MouseButton1Click:Connect(function()\n    toggle()\nend)'
  },
  {
    id: 'waitforchild-sin-timeout',
    severity: 'info',
    test(l) { return /:WaitForChild\(\s*["'][^"']+["']\s*\)/.test(l); },
    message: '`WaitForChild` sin timeout puede colgarse para siempre.',
    fix: 'local pg = plr:WaitForChild("PlayerGui", 10)'
  },
  {
    id: 'localplayer-temprano',
    severity: 'warn',
    test(l, c) { return /game\.Players\.LocalPlayer/.test(l) && c.i < 6; },
    message: '`LocalPlayer` puede ser nil en las primeras líneas.',
    fix: 'local plr = game.Players.LocalPlayer or game.Players.PlayerAdded:Wait()'
  },
  {
    id: 'sin-getservice',
    severity: 'info',
    test(l) { return /game\.(Players|Workspace|ReplicatedStorage|TweenService|UserInputService|RunService)\b/.test(l); },
    message: 'Indexar el servicio directo falla en algunos juegos.',
    fix: 'local Players = game:GetService("Players")'
  },
  {
    id: 'httpget-sin-pcall',
    severity: 'warn',
    test(l, c) { return /HttpGet/.test(l) && !c.has(/pcall/); },
    message: '`HttpGet` sin `pcall`: si el host cae, el script muere sin aviso.',
    fix: 'local ok, res = pcall(game.HttpGet, game, url)\nif not ok then return warn(res) end'
  },
  {
    id: 'loadstring-sin-pcall',
    severity: 'warn',
    test(l, c) { return /loadstring/.test(l) && !c.has(/pcall/); },
    message: '`loadstring` sin `pcall` propaga el error al usuario.',
    fix: 'assert(pcall(loadstring(codigo)))'
  },
  {
    id: 'http-inseguro',
    severity: 'warn',
    test(l) { return /["']http:\/\//.test(l); },
    message: 'Enlace `http://`: usa `https://` para evitar bloqueos.',
    fix: 'https://tu-dominio/s/abc'
  },
  {
    id: 'require-sin-pcall',
    severity: 'warn',
    test(l, c) { return /\brequire\s*\(/.test(l) && !c.has(/pcall/); },
    message: '`require` sin `pcall` rompe el script si el módulo no carga.',
    fix: 'local ok, mod = pcall(require, id)'
  },
  {
    id: 'sin-limpieza',
    severity: 'info',
    test(l, c) {
      if (!/:Connect\(/.test(l)) return false;
      return !c.has(/Disconnect|:Destroy\(\)/);
    },
    message: 'Conexiones sin `Disconnect` ni `Destroy`: fuga de memoria al recargar.',
    fix: 'conexion:Disconnect()\ngui:Destroy()'
  },
  {
    id: 'instance-en-bucle',
    severity: 'warn',
    test(l, c) {
      if (!/Instance\.new/.test(l)) return false;
      const antes = c.lines.slice(Math.max(0, c.i - 10), c.i).join('\n');
      return /(for|while)\b[^\n]*\bdo\b/.test(antes);
    },
    message: '`Instance.new` dentro de un bucle: rendimiento bajo.',
    fix: 'local plantilla = Instance.new("Frame")\nfor i = 1, 10 do plantilla:Clone().Parent = contenedor end'
  },
  {
    id: 'drawing-sin-remove',
    severity: 'warn',
    test(l, c) { return /Drawing\.new/.test(l) && !c.has(/\.Remove\(/); },
    message: 'Objetos `Drawing` sin `.Remove()` quedan dibujados para siempre.',
    fix: 'caja.Visible = false\ncaja:Remove()'
  },
  {
    id: 'global-filtrada',
    severity: 'warn',
    test(l) {
      return /^[A-Za-z_]\w*\s*=\s*[^=]/.test(l) && !/^(local|if|elseif|return|function)\b/.test(l);
    },
    message: 'Variable global sin `local`: contamina `_G` y choca con otros scripts.',
    fix: 'local estado = {}'
  },
  {
    id: 'setcore-sin-pcall',
    severity: 'warn',
    test(l) { return /SetCore\s*\(/.test(l) && !/pcall/.test(l); },
    message: '`SetCore` falla si CoreGui aún no cargó.',
    fix: 'pcall(function()\n    StarterGui:SetCore("SendNotification", datos)\nend)'
  },
  {
    id: 'rawmetatable-sin-pcall',
    severity: 'warn',
    test(l, c) { return /getrawmetatable/.test(l) && !c.has(/pcall/); },
    message: '`getrawmetatable` puede devolver nil en algunos ejecutores.',
    fix: 'local ok, mt = pcall(getrawmetatable, obj)\nif not ok or not mt then return end'
  },
  {
    id: 'igualdad-en-if',
    severity: 'error',
    test(l) { return /^\s*(else)?if\b/.test(l) && /[^=<>~!]=[^=]/.test(l) && !/\bthen\b/.test(l); },
    message: 'Comparación con `=` dentro de un `if`: Lua exige `==`.',
    fix: 'if valor == 1 then'
  },
  {
    id: 'concat-numero',
    severity: 'info',
    test(l, c) { return /\.\.\s*[0-9]/.test(l) && !c.has(/tostring/); },
    message: 'Concatenar números sin `tostring` falla si el valor es nil.',
    fix: '"Valor: " .. tostring(n)'
  },
  {
    id: 'gsub-url',
    severity: 'info',
    test(l) { return /string\.gsub/.test(l) && /http/.test(l); },
    message: '`string.gsub` sobre URLs escapa caracteres y rompe la firma del enlace.',
    fix: 'local url = BASE .. id .. "?t=" .. token'
  },
  {
    id: 'print-depuracion',
    severity: 'info',
    test(l) { return /^\s*print\s*\(/.test(l); },
    message: '`print` suelto en producción: usa `warn` con prefijo.',
    fix: 'warn("[Vault] listo")'
  },
  {
    id: 'pcall-vacio',
    severity: 'info',
    test(l) { return /pcall\s*\(\s*function\s*\(\s*\)\s*end\s*\)/.test(l); },
    message: '`pcall` con función vacía no protege nada.',
    fix: 'pcall(function()\n    accion()\nend)'
  },
  {
    id: 'gui-global',
    severity: 'info',
    test(l) { return /_G\./.test(l); },
    message: '`_G` es compartido entre scripts: prefiere `getgenv()` en ejecutores.',
    fix: 'getgenv().VaultActivo = true'
  },
  {
    id: 'input-sin-servicio',
    severity: 'info',
    test(l, c) { return /Enum\.KeyCode/.test(l) && !c.has(/UserInputService/); },
    message: 'Teclas sin `UserInputService`: no detecta input en móvil.',
    fix: 'local uis = game:GetService("UserInputService")\nuis.InputBegan:Connect(function(i) if i.KeyCode == Enum.KeyCode.K then toggle() end end)'
  },
  {
    id: 'random-sin-semilla',
    severity: 'info',
    test(l) { return /math\.random/.test(l); },
    message: '`math.random` sin semilla repite la misma secuencia.',
    fix: 'math.randomseed(os.clock() * 1e5)'
  },
  {
    id: 'tween-sin-estilo',
    severity: 'info',
    test(l, c) { return /TweenInfo\.new/.test(l) && !c.has(/EasingStyle/); },
    message: 'Tween sin `EasingStyle` se siente tosco.',
    fix: 'TweenInfo.new(0.25, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)'
  }
];

module.exports = { RULES };