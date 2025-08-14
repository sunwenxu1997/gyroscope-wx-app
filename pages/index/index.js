// index.js
const GyroToTranslate = require("../../utils/GyroToTranslate.js");
Page({
  data: {
    p: {},
    translateX: 0,
    translateY: 0,
    translateZ: 0,
    layers: {},
  },
  onShow: function () {
    // 初始化转换器
    this.gyroController = new GyroToTranslate();
    // 添加图层配置 - 可以根据需要添加任意多个图层
    this.gyroController.addLayer("xuehua", {
      factor: 100,
      max: 300,
    });
    this.gyroController.addLayer("renwu", {
      factor: 30,
      max: 100,
      reverseX: true,
      reverseY: true,
    });
    this.gyroController.addLayer("yanghuang", {
      factor: 20,
      max: 200,
    });
    this.gyroController.addLayer("guangxian", {
      factor: 100,
      max: 200,
      reverseX: true,
      reverseY: true,
    });

    // 初始化图层数据
    this.setData({
      layers: this.gyroController.getInitialPositions(),
    });
    // 开启陀螺仪监听
    wx.startGyroscope({
      interval: "ui",
      success: () => {
        // 监听陀螺仪数据
        this.gyroListener = wx.onGyroscopeChange((res) => {
          // 更新所有图层位移
          const layerTranslations = this.gyroController.updateAllLayers(res);
          // console.log(layerTranslations);
          this.setData({ layers: layerTranslations });
        });
      },
    });
  },
  onUnload() {
    wx.stopGyroscope();
    this.gyroListener && this.gyroListener();
  },
});
