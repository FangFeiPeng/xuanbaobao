import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { Application, Ticker } from 'pixi.js';
import { Live2DModel } from 'pixi-live2d-display/cubism4';
import { PetAction } from '../../models/pet-state.model';

@Component({
  selector: 'app-live2d-canvas', standalone: true,
  template: '<div #host class="live2d-host"></div>',
  styles: [':host,.live2d-host{display:block;width:100%;height:100%;pointer-events:none}']
})
export class Live2dCanvasComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('host', { static: true }) host!: ElementRef<HTMLDivElement>;
  @Input() action: PetAction = 'idle';
  @Input() modelUrl = 'assets/live2d/deepseek/大肥鱼.model3.json';
  private app?: Application;
  private model?: Live2DModel;
  private disposed = false;
  private tick?: (delta: number) => void;

  async ngAfterViewInit(): Promise<void> {
    this.disposed = false;
    try {
      const app = new Application({ width: 320, height: 440, backgroundAlpha: 0, antialias: true, autoStart: true });
      this.app = app;
      this.host.nativeElement.appendChild(app.view);
      Live2DModel.registerTicker(Ticker);
      const model = await Live2DModel.from(
        this.modelUrl,
        { autoInteract: false }
      );
      if (this.disposed) { model.destroy(); return; }
      this.model = model;
      console.log('Live2D 模型加载成功');

      console.log('模型对象:', model);

      console.log('模型宽度:', model.width);
      console.log('模型高度:', model.height);

      console.log('模型边界:', model.getLocalBounds());

      console.log('模型是否可见:', model.visible);
      const bounds = model.getLocalBounds();
      const scale = Math.min(300 / bounds.width, 420 / bounds.height);
      model.scale.set(scale);
      model.position.set(160 - (bounds.x + bounds.width / 2) * scale, 220 - (bounds.y + bounds.height / 2) * scale);
      app.stage.addChild(model);
      // The original model3.json did not register any motion groups.
      // Start the model's own looped IDLE animation.
      model.motion('Idle', 0).catch(error => console.warn('Idle motion failed:', error));

      console.log('PixiJS Stage 子对象数量:', app.stage.children.length);

      console.log('模型缩放:', model.scale.x, model.scale.y);

      console.log('模型位置:', model.x, model.y);
      let elapsed = 0;
      // this.tick = delta => {
      //   elapsed += delta;
      //   const internal = model.internalModel;
      //   const core = internal?.coreModel as {
      //     setParameterValueById: (
      //       parameterId: string,
      //       value: number
      //     ) => void;
      //   } | undefined;
      //   if (!core) return;
      //   if (this.action === 'talking') {
      //     core.setParameterValueById('ParamMouthOpenY', .25 + .6 * Math.abs(Math.sin(elapsed * .24)));
      //   } else if (this.action === 'sleeping') {
      //     core.setParameterValueById('ParamEyeLOpen', 0);
      //     core.setParameterValueById('ParamEyeROpen', 0);
      //   }
      // };
      let previousAction: PetAction = this.action;
      let tapIndex = 0;
      this.tick = (_delta: number) => {
        if (this.action === previousAction) return;
        previousAction = this.action;
        if (this.action === 'playing') {
          const tapCount = 7;
          model.motion('Tap', tapIndex++ % tapCount).catch(error => console.warn('Tap motion failed:', error));
        } else if (this.action === 'idle') {
          model.motion('Idle', 0).catch(error => console.warn('Idle motion failed:', error));
        }
      };
      app.ticker.add(this.tick);
    } catch (error) {
      console.error('Live2D load failed. Check model assets and Cubism Core.', error);
      this.host.nativeElement.textContent = 'Live2D 模型未加载，请检查资源路径';
    }
  }
  ngOnChanges(_changes: SimpleChanges): void { /* action is read by the ticker */ }
  ngOnDestroy(): void {
    this.disposed = true;
    if (this.app && this.tick) this.app.ticker.remove(this.tick);
    this.app?.destroy(true, { children: true, texture: true, baseTexture: true });
  }
}
