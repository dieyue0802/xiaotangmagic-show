import * as THREE from 'three';

// --- 1. 场景初始化 ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 45;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.getElementById('canvas-container').appendChild(renderer.domElement);

// --- 2. 粒子系统配置 ---
const particleCount = 20000;
const geometry = new THREE.BufferGeometry();

// 创建数据数组
const positions = new Float32Array(particleCount * 3);
const targets = new Float32Array(particleCount * 3);
const randoms = new Float32Array(particleCount * 3);

// 初始化随机位置
for (let i = 0; i < particleCount; i++) {
    randoms[i*3] = (Math.random() - 0.5) * 100;
    randoms[i*3+1] = (Math.random() - 0.5) * 100;
    randoms[i*3+2] = (Math.random() - 0.5) * 100;
    
    positions[i*3] = randoms[i*3];
    positions[i*3+1] = randoms[i*3+1];
    positions[i*3+2] = randoms[i*3+2];
}

// 🟢 关键修正：先将属性绑定到 geometry 上！
// 之前报错是因为这三行写在了函数调用的后面
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aTarget', new THREE.BufferAttribute(targets, 3));
geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 3));

// --- 3. 定义形状函数 ---

// 形状1：球体
function setSphereShape() {
    for (let i = 0; i < particleCount; i++) {
        const r = 12 + Math.random() * 2;
        const phi = Math.acos(-1 + (2 * i) / particleCount);
        const theta = Math.sqrt(particleCount * Math.PI) * phi;
        targets[i*3] = r * Math.cos(theta) * Math.sin(phi);
        targets[i*3+1] = r * Math.sin(theta) * Math.sin(phi);
        targets[i*3+2] = r * Math.cos(phi);
    }
    // 现在 geometry.attributes.aTarget 已经存在了，所以不会报错了
    geometry.attributes.aTarget.needsUpdate = true;
}

// 形状2：立方体
function setCubeShape() {
    const side = 20;
    for (let i = 0; i < particleCount; i++) {
        targets[i*3] = (Math.random() - 0.5) * side;
        targets[i*3+1] = (Math.random() - 0.5) * side;
        targets[i*3+2] = (Math.random() - 0.5) * side;
    }
    geometry.attributes.aTarget.needsUpdate = true;
}

// 形状3：小唐专属文字
function setTextShape() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 600;
    canvas.height = 300; 

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 80px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    ctx.fillText("小唐天天开心", canvas.width / 2, canvas.height / 2 - 50);
    ctx.fillText("暴富暴帅", canvas.width / 2, canvas.height / 2 + 50);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const validPoints = [];

    for (let y = 0; y < canvas.height; y += 4) {
        for (let x = 0; x < canvas.width; x += 4) {
            const index = (y * canvas.width + x) * 4;
            if (data[index + 3] > 128) {
                validPoints.push({
                    x: (x - canvas.width / 2) * 0.15, 
                    y: -(y - canvas.height / 2) * 0.15,
                    z: 0 
                });
            }
        }
    }

    if (validPoints.length > 0) {
        for (let i = 0; i < particleCount; i++) {
            const point = validPoints[i % validPoints.length];
            targets[i*3] = point.x;
            targets[i*3+1] = point.y;
            targets[i*3+2] = point.z;
        }
    }
    geometry.attributes.aTarget.needsUpdate = true;
}

// 🟢 关键修正：必须在 geometry.setAttribute 之后才能调用
setSphereShape(); 

// --- 4. 着色器材质 ---
const material = new THREE.ShaderMaterial({
    uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 }, 
        uColor: { value: new THREE.Color('#00ffff') }
    },
    vertexShader: `
        uniform float uTime;
        uniform float uProgress;
        attribute vec3 aTarget;
        attribute vec3 aRandom;
        
        void main() {
            vec3 pos = mix(aRandom, aTarget, uProgress);
            pos.z += sin(uTime * 1.5 + pos.x * 0.1) * 2.0 * (1.0 - uProgress); 
            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = (200.0 / -mvPosition.z); 
            gl_Position = projectionMatrix * mvPosition;
        }
    `,
    fragmentShader: `
        uniform vec3 uColor;
        void main() {
            float dist = distance(gl_PointCoord, vec2(0.5));
            if (dist > 0.5) discard;
            float glow = 1.0 - (dist * 2.0);
            glow = pow(glow, 2.0);
            gl_FragColor = vec4(uColor, glow);
        }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
});

const particles = new THREE.Points(geometry, material);
scene.add(particles);

// --- 5. UI 交互 ---
window.changePattern = (type) => {
    if (type === 'sphere') {
        setSphereShape();
        material.uniforms.uColor.value.set('#00ffff');
    }
    else if (type === 'cube') {
        setCubeShape();
        material.uniforms.uColor.value.set('#00ff00');
    }
    else if (type === 'xiaotang') {
        setTextShape();
        material.uniforms.uColor.value.set('#ff0055');
    }
};

document.getElementById('colorPicker').addEventListener('input', (e) => {
    material.uniforms.uColor.value.set(e.target.value);
});

document.getElementById('fullscreenBtn').addEventListener('click', () => {
    document.documentElement.requestFullscreen();
});

// --- 6. 手势识别逻辑 (注意：这里直接使用 window.Hands) ---
const videoElement = document.getElementById('video-input');
let gestureProgress = 0;

function onResults(results) {
    const statusText = document.getElementById('status-text');
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        const wrist = landmarks[0];
        const indexTip = landmarks[8];
        const distance = Math.sqrt(
            Math.pow(indexTip.x - wrist.x, 2) + Math.pow(indexTip.y - wrist.y, 2)
        );

        if (distance < 0.25) {
            gestureProgress = 1; 
            statusText.innerText = "✊ 正在召唤 (握拳)";
            statusText.style.color = "#00ff00";
        } else {
            gestureProgress = 0; 
            statusText.innerText = "🖐️ 能量发散 (张开)";
            statusText.style.color = "#ff8800";
        }
    } else {
        statusText.innerText = "🚫 未检测到手";
        statusText.style.color = "#888";
    }
}

// 确保 Hands 对象存在 (MediaPipe 是否加载成功)
if (window.Hands) {
    const hands = new Hands({locateFile: (file) => {
        return `https://unpkg.com/@mediapipe/hands/${file}`;
    }});
    hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
    });
    hands.onResults(onResults);

    const cameraUtils = new Camera(videoElement, {
        onFrame: async () => {
            await hands.send({image: videoElement});
        },
        width: 640,
        height: 480
    });
    cameraUtils.start();
} else {
    console.error("MediaPipe Hands 模块未加载，请检查网络或 index.html");
}

// --- 7. 动画循环 ---
let currentProgress = 0;
function animate() {
    requestAnimationFrame(animate);

    particles.rotation.y += 0.001; 
    currentProgress += (gestureProgress - currentProgress) * 0.08;
    
    material.uniforms.uTime.value += 0.01;
    material.uniforms.uProgress.value = currentProgress;
    
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
