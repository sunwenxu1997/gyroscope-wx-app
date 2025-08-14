/**
 * 实现原理说明
1.物理关系：
  角速度（rad/s）× 时间（s）= 旋转角度（rad）
  旋转角度 × 转换系数 = 位移偏移量（px）
2.核心计算步骤：
  记录每次数据的时间戳，计算与上一次的时间差（Δt）
  计算角度变化：Δθ = 角速度 × Δt
  累积角度：θ_total = θ_total + Δθ
  转换为位移：translate = θ_total × 转换系数
3.关键参数调整：
  factor：控制灵敏度，值越大，相同角度下位移越大
  max：限制最大偏移量，防止元素移出屏幕
  轴向映射关系可根据实际需求调整（示例中 y 轴旋转对应左右位移）
4.使用建议：
  对于需要精确控制的场景，可以添加低通滤波处理数据噪声
  长时间使用后可能出现累积误差，可在特定时机调用reset()方法重置
  不同设备的陀螺仪灵敏度有差异，建议提供用户可调节的灵敏度设置
 */
/**
 * 陀螺仪角速度转位移偏移量工具
 * 核心原理：角速度 × 时间 = 旋转角度 → 角度 × 转换系数 = 位移偏移
 */
class GyroToTranslate {
  constructor() {
    // 位移转换系数（角度每弧度对应的像素偏移）
    this.factor = 60; // 可调整，值越大位移越灵敏
    // 最大偏移限制（防止过度偏移）
    this.max = 200;
    // 上一次计算的时间戳
    this.lastTime = null;
    // 累计的旋转角度（弧度）
    this.accumulatedAngle = {
      x: 0,
      y: 0,
      z: 0,
    };
    // 图层配置，key为图层ID，value为配置
    this.layers = {};
    // 小数点保留位数（默认2位）
    this.precision = 2;
    // 反向开关状态（整体反向）
    this.reverse = false;
    // 各轴独立反向控制（优先级高于整体反向）
    this.axisReverse = {
      x: false,
      y: false,
      z: false,
    };
  }

  /**
   * 重置累计状态
   */
  reset() {
    this.lastTime = null;
    this.accumulatedAngle = {
      x: 0,
      y: 0,
      z: 0,
    };
  }

  /**
   * 四舍五入处理精度
   * @param {number} value - 要处理的数值
   * @returns {number} 处理后的数值
   */
  roundToPrecision(value) {
    const factor = Math.pow(10, this.precision);
    return Math.round(value * factor) / factor;
  }
  /**
   * 应用反向处理
   * @param {number} value - 原始值
   * @param {string} axis - 轴名称
   * @returns {number} 处理后的值
   */
  applyReverse(value, axis) {
    // 轴独立反向优先于整体反向
    if (this.axisReverse[axis]) {
      return -value;
    }
    // 应用整体反向
    return this.reverse ? -value : value;
  }
  /**
   * 添加图层配置
   * @param {string} layerId - 图层唯一标识
   * @param {Object} config - 图层配置
   * @param {number} config.factor - 位移转换系数（默认20）
   * @param {number} config.max - 最大偏移限制（默认200）
   * @param {boolean} config.reverseX - X轴反向（默认false）
   * @param {boolean} config.reverseY - Y轴反向（默认false）
   * @param {boolean} config.reverseZ - Z轴反向（默认false）
   */
  addLayer(layerId, config = {}) {
    this.layers[layerId] = {
      factor: config.factor || this.factor,
      max: config.max || this.max,
      reverseX: config.reverseX || false,
      reverseY: config.reverseY || false,
      reverseZ: config.reverseZ || false,
      ...config,
    };
  }

  /**
   * 计算单个图层的位移偏移
   * @param {string} layerId - 图层ID
   * @returns {Object} 位移偏移量 {translateX, translateY, translateZ}
   */
  calculateLayerTranslation(layerId) {
    const layer = this.layers[layerId];
    if (!layer) return null;

    // 计算基础位移
    let translateX = this.accumulatedAngle.y * layer.factor;
    let translateY = -this.accumulatedAngle.x * layer.factor;
    let translateZ = this.accumulatedAngle.z * layer.factor;

    // 应用反向设置
    if (layer.reverseX) translateX = -translateX;
    if (layer.reverseY) translateY = -translateY;
    if (layer.reverseZ) translateZ = -translateZ;

    // 限制最大偏移
    const clamp = (value, max) => Math.max(-max, Math.min(max, value));
    translateX = clamp(translateX, layer.max);
    translateY = clamp(translateY, layer.max);
    translateZ = clamp(translateZ, layer.max);

    // 应用精度处理
    return {
      translateX: this.roundToPrecision(translateX),
      translateY: this.roundToPrecision(translateY),
      translateZ: this.roundToPrecision(translateZ),
    };
  }

  /**
   * 处理陀螺仪数据并更新所有图层位移
   * @param {Object} gyroData - 陀螺仪数据 {x, y, z}
   * @returns {Object} 所有图层的位移数据，key为图层ID，value为位移对象
   */
  updateAllLayers(gyroData) {
    const { x, y, z } = gyroData;
    const now = Date.now();

    // 首次调用初始化时间
    if (!this.lastTime) {
      this.lastTime = now;
      return this.getInitialPositions();
    }

    // 计算时间差（秒）
    const deltaTime = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // 更新累计角度
    this.accumulatedAngle.x += x * deltaTime;
    this.accumulatedAngle.y += y * deltaTime;
    this.accumulatedAngle.z += z * deltaTime;

    // 计算所有图层的位移
    const allTranslations = {};
    Object.keys(this.layers).forEach((layerId) => {
      allTranslations[layerId] = this.calculateLayerTranslation(layerId);
    });

    return allTranslations;
  }

  /**
   * 获取所有图层的初始位置（全为0）
   */
  getInitialPositions() {
    const positions = {};
    Object.keys(this.layers).forEach((layerId) => {
      positions[layerId] = {
        translateX: 0,
        translateY: 0,
        translateZ: 0,
      };
    });
    return positions;
  }
}
module.exports = GyroToTranslate;
