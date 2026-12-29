# 《雪落莱希》素材与署名

从教堂墙面的木瓦到远处雪坡的起伏，场景结合了莱希的实拍照片、地形测量、航拍和手工建模。下文列出原作者、来源、使用方式和许可。点击照片名可打开 Wikimedia Commons 上的原图页面。

**分享与再利用**　转发游戏时请保留署名页。使用了 CC BY-SA 照片的合成贴图经过裁切、透视校正、调色与拼合，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享。每张原照的许可见表格。组件、数据和模型分别沿用各自许可，本页未给整个项目设定统一的开源许可。

首段步行数据 `assets/walk.bin` 从同一场景导出。远景、雪坡、树木和碰撞数据沿用下列素材的署名与许可，含 CC BY-SA 照片的合成画面同样按 CC BY-SA 4.0 共享。

## 制作工具与程序

| 名称 | 在游戏中的用途 | 说明 |
|---|---|---|
| [photo-walk](https://github.com/yangkaidi111-design/photo-walk) · yangkaidi111-design | 旅行相册和冬季场景的初始模板 | 以 [6559961 版](https://github.com/yangkaidi111-design/photo-walk/tree/6559961b01fda34a7c9437bc74da9c74f1220eff/photo-walk) 为基础，扩展了村庄、滑雪、飞行与交互功能 |
| [Three.js r160](https://github.com/mrdoob/three.js/tree/r160) · © 2010–2023 three.js authors | WebGL 场景渲染 | [MIT 许可全文](licenses/Three.js-MIT.txt) · 对部分静态纹理调整了上传方式 |
| [Rapier 3D 兼容包 0.17.3](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.17.3) · Dimforge | 碰撞检测与刚体模拟 | [Apache 2.0 许可全文](licenses/Rapier-Apache-2.0.txt) · 对 CommonJS 包作了浏览器封装，去掉源码映射注释，改用无损压缩与解压加载 WebAssembly，解压后的二进制保持不变 |
| [DejaVu Fonts](https://dejavu-fonts.github.io/) · Sans 和 Serif | 路牌、黑板、门牌等贴图中的字样 | 使用常规和粗体字形，未随网页分发字体文件。[字体许可](https://dejavu-fonts.github.io/License.html) |

公开版已移除模板音乐和录制的音效，声音由程序实时生成。

## 地形与冬季航拍

地形、树高和地籍轮廓 © Bundesamt für Eich- und Vermessungswesen（BEV）。冬季航片、拼接资料和索道线位 © Land Vorarlberg / VoGIS。以下数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 标注，已为本作裁切、投影、校正或重建。

| 来源 | 数据 | 场景用途 |
|---|---|---|
| BEV | [ALS DTM · Höhenraster 1 m · 2025-09-15](https://data.bev.gv.at/geonetwork/srv/ger/catalog.search#/metadata/2e76c627-ba09-40d0-beec-c911bf7c58d6) | 生成山谷与雪场的地表网格 |
| BEV | [ALS DSM · Höhenraster 1 m · 2025-09-15](https://data.bev.gv.at/geonetwork/srv/ger/catalog.search#/metadata/5843dbcf-1498-4a28-a646-8d2df4406349) | 估算树高、檐口和屋脊高度 |
| BEV，经 VoGIS 转发 | [Kataster Grafik · DKM](https://data.bev.gv.at/geonetwork/srv/ger/catalog.search#/metadata/43963de0-b9b2-4376-87a2-01d8f41c8d4b) | 定位镇区建筑轮廓 |
| Land Vorarlberg / VoGIS | [Echtfarben-Winterluftbilder 2024–25](https://www.data.gv.at/katalog/dataset/0219d10d-cea7-43b9-9a3a-d2fcaf16d0c8) | 地面、屋顶和选道地图底图。莱希片区摄于 2025 年 2 月 18 日 |
| Land Vorarlberg / VoGIS | [Luftbildmittelpunkte 2024–25](https://www.data.gv.at/katalog/dataset/3a069f28-3bfd-42a1-b05c-5e48e13beabc) | 根据航片投影中心校正屋顶和树冠的位置 |
| Land Vorarlberg / VoGIS | [Schnittlinien 2024–25](https://www.data.gv.at/katalog/dataset/6e9d0d07-a879-4b92-ab5d-ab84d4ef9f66) | 确定相邻航片的拼接边界 |
| Land Vorarlberg / VoGIS | [Skilifte, Personen- und Materialseilbahnen](https://www.data.gv.at/katalog/dataset/4f64e9dd-9e07-416e-83df-bf33800804ae) | 布置吊椅与缆车。支架位置和高度参考航拍中的影子 |

建筑轮廓来自 VoGIS 的 `vogis:gebaeudeflaechen` 服务，许可依据为 BEV 的原始地籍数据说明。

教堂街区另参考了 © Land Vorarlberg / VoGIS 的激光雷达高程。州测绘与地理信息局（Landesamt für Vermessung und Geoinformation Vorarlberg）提供两个分辨率为 50 厘米的图层，分别为 [地表模型](https://vogis.cnv.at/mapserver/mapserv?map=i_hoehen_und_gelaende_r_wms.map&request=GetMetadata&layer=hoehenmodell_gelaende_50cm) 和 [表面模型](https://vogis.cnv.at/mapserver/mapserv?map=i_hoehen_und_gelaende_r_wms.map&request=GetMetadata&layer=hoehenmodell_oberflaeche_50cm)。本作仅参考高程数值确定建筑尺寸、朝向和屋顶位置，没有重新分发 WMS 图层。这两份图层元数据未单列许可证。

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的建筑轮廓仅用于辨认建筑与初步定位，未打包进游戏。原始数据采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。

## 相册中的四张照片

这四张照片用于早期空间相册，现保留原件与署名。网页开场取自游戏的三维场景，启动时无需下载这组相册图。原封面裁切到 3∶2，其余三张采用 Commons 提供的缩略图。《Lech Dorfkirche》也用于下文的街区重建。

| 用途 | 原图 | 作者与许可 |
|---|---|---|
| 晴天主图 | [Lech am Arlberg 2006](https://commons.wikimedia.org/wiki/File:Lech_am_Arlberg_2006.jpg) | Florian Lindner · [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| 侧向俯瞰 | [Lech - panoramio (4)](https://commons.wikimedia.org/wiki/File:Lech_-_panoramio_%284%29.jpg) | qwesy qwesy · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 村中钟楼 | [Lech Dorfkirche](https://commons.wikimedia.org/wiki/File:Lech_Dorfkirche.jpg) | Florian Lindner · [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| 河畔街景 | [Hotel Pfefferkorn ^ Tannbergerhof ^ Sport Strolz in Lech - panoramio](https://commons.wikimedia.org/wiki/File:Hotel_Pfefferkorn_%5E_Tannbergerhof_%5E_Sport_Strolz_in_Lech_-_panoramio.jpg) | qwesy qwesy · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

## 教堂与街区重建用图

下列 38 张照片中，19 张用于估算拍摄位置和建筑形状，其中 13 张还提供了表面纹理。其他照片用来比对细节、辨认地点或尝试匹配机位。

### 参与重建与贴图的 13 张照片

| 原图 | 作者 | 许可 |
|---|---|---|
| [Alte Pfarrkirche Lech am Arlberg 2017.JPG](https://commons.wikimedia.org/wiki/File:Alte_Pfarrkirche_Lech_am_Arlberg_2017.JPG) | Böhringer | [CC BY-SA 3.0 at](https://creativecommons.org/licenses/by-sa/3.0/at/deed.en) |
| [Pfarrkirche hl Nikolaus in Lech 1.JPG](https://commons.wikimedia.org/wiki/File:Pfarrkirche_hl_Nikolaus_in_Lech_1.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| [Pfarrkirche hl Nikolaus in Lech 2.JPG](https://commons.wikimedia.org/wiki/File:Pfarrkirche_hl_Nikolaus_in_Lech_2.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| [Pfarrkirche hl Nikolaus in Lech 3.JPG](https://commons.wikimedia.org/wiki/File:Pfarrkirche_hl_Nikolaus_in_Lech_3.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| [Pfarrkirche hl. Nikolaus in Lech 01.JPG](https://commons.wikimedia.org/wiki/File:Pfarrkirche_hl._Nikolaus_in_Lech_01.JPG) | Petr1888 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Lech Pfarrkirche Schulzentrum Vogelperspektive.jpg](https://commons.wikimedia.org/wiki/File:Lech_Pfarrkirche_Schulzentrum_Vogelperspektive.jpg) | Herbert Heim | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Lech-Kirche-06ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-06ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Lech-Kirche-04ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-04ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Lech - Anger 01.jpg](https://commons.wikimedia.org/wiki/File:Lech_-_Anger_01.jpg) | Basotxerri | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Bei Dorf 16 Lech, Mesmerställi .JPG](https://commons.wikimedia.org/wiki/File:Bei_Dorf_16_Lech,_Mesmerst%C3%A4lli_.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| [Bei Dorf 16 Lech, Mesmerställi.JPG](https://commons.wikimedia.org/wiki/File:Bei_Dorf_16_Lech,_Mesmerst%C3%A4lli.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| [Schulzentrum und Neue Pfarrkirche in Lech 1.JPG](https://commons.wikimedia.org/wiki/File:Schulzentrum_und_Neue_Pfarrkirche_in_Lech_1.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| [Tiefgarage Anger unter der Kirche in Lech - panoramio.jpg](https://commons.wikimedia.org/wiki/File:Tiefgarage_Anger_unter_der_Kirche_in_Lech_-_panoramio.jpg) | [qwesy qwesy](https://web.archive.org/web/20161020042621/http://www.panoramio.com/photo/68615753) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) |

### 仅用于估算机位和形状的 6 张照片

| 原图 | 作者 | 许可 |
|---|---|---|
| [Lech-Kirche-05ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-05ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Lech-Kirche-01ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-01ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Lech Dorfkirche.jpg](https://commons.wikimedia.org/wiki/File:Lech_Dorfkirche.jpg) | Florian Lindner | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5) |
| [Lech Dorfzentrum Schrägluftbild.jpg](https://commons.wikimedia.org/wiki/File:Lech_Dorfzentrum_Schr%C3%A4gluftbild.jpg) | Herbert Heim | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Pfarrkirche Lech.jpg](https://commons.wikimedia.org/wiki/File:Pfarrkirche_Lech.jpg) | Saibo29 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Pfarrkirche Lech am Arlberg.jpg](https://commons.wikimedia.org/wiki/File:Pfarrkirche_Lech_am_Arlberg.jpg) | [Sammlung Risch-Lau, Vorarlberger Landesbibliothek](https://pid.volare.vorarlberg.at/o:10875) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |

### 比对、参考与试配的 19 张照片

| 原图 | 作者 | 许可 | 用途 |
|---|---|---|---|
| [Pfarrkirche hl Nikolaus in Lech 4.jpg](https://commons.wikimedia.org/wiki/File:Pfarrkirche_hl_Nikolaus_in_Lech_4.jpg) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 全景比对 |
| [Pfarrkirche hl Nikolaus in Lech 5.jpg](https://commons.wikimedia.org/wiki/File:Pfarrkirche_hl_Nikolaus_in_Lech_5.jpg) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 全景比对 |
| [Lech-Sankt Nikolaus-01.jpg](https://commons.wikimedia.org/wiki/File:Lech-Sankt_Nikolaus-01.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 未匹配机位 |
| [Portal Pfarrkirche hl Nikolaus in Lech.JPG](https://commons.wikimedia.org/wiki/File:Portal_Pfarrkirche_hl_Nikolaus_in_Lech.JPG) | Böhringer | [CC BY-SA 3.0 at](https://creativecommons.org/licenses/by-sa/3.0/at/deed.en) | 参考 |
| [Schulzentrum und Neue Pfarrkirche in Lech.jpg](https://commons.wikimedia.org/wiki/File:Schulzentrum_und_Neue_Pfarrkirche_in_Lech.jpg) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Schulzentrum und Neue Pfarrkirche in Lech .jpg](https://commons.wikimedia.org/wiki/File:Schulzentrum_und_Neue_Pfarrkirche_in_Lech_.jpg) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Dorf 16 Lech, Alte Volksschule.JPG](https://commons.wikimedia.org/wiki/File:Dorf_16_Lech,_Alte_Volksschule.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 未匹配机位 |
| [Huber Haus, Heimatmuseum, Dorf 26 Lech 1.JPG](https://commons.wikimedia.org/wiki/File:Huber_Haus,_Heimatmuseum,_Dorf_26_Lech_1.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Huber Haus, Heimatmuseum, Dorf 26 Lech 2.JPG](https://commons.wikimedia.org/wiki/File:Huber_Haus,_Heimatmuseum,_Dorf_26_Lech_2.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Huber Haus, Heimatmuseum, Dorf 26 Lech 3.JPG](https://commons.wikimedia.org/wiki/File:Huber_Haus,_Heimatmuseum,_Dorf_26_Lech_3.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Huber Haus, Heimatmuseum, Dorf 26 Lech 4.JPG](https://commons.wikimedia.org/wiki/File:Huber_Haus,_Heimatmuseum,_Dorf_26_Lech_4.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Huber Haus, Heimatmuseum, Dorf 26 Lech 5.JPG](https://commons.wikimedia.org/wiki/File:Huber_Haus,_Heimatmuseum,_Dorf_26_Lech_5.JPG) | böhringer friedrich | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | 参考 |
| [Lech - Ort 04.jpg](https://commons.wikimedia.org/wiki/File:Lech_-_Ort_04.jpg) | Basotxerri | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 参考 |
| [Lech - Baustelle 01.jpg](https://commons.wikimedia.org/wiki/File:Lech_-_Baustelle_01.jpg) | Basotxerri | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 参考 |
| [Lech - Denkmal Olympische Spiele 02.jpg](https://commons.wikimedia.org/wiki/File:Lech_-_Denkmal_Olympische_Spiele_02.jpg) | Basotxerri | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 参考 |
| [Lech-Kirche-Neu-01ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-Neu-01ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 参考 |
| [Lech-Kirche-02ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-02ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 参考 |
| [Lech-Kirche-03ASD.jpg](https://commons.wikimedia.org/wiki/File:Lech-Kirche-03ASD.jpg) | Asurnipal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 参考 |
| [Skilifte in Lech - panoramio.jpg](https://commons.wikimedia.org/wiki/File:Skilifte_in_Lech_-_panoramio.jpg) | [qwesy qwesy](https://web.archive.org/web/20161027225040/http://www.panoramio.com/photo/94157877) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | 参考 |

## 树木、栏杆与材质

以下模型与纹理采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。游戏对模型进行了转换、组合与积雪处理。

| 画面元素 | 来源与作者 |
|---|---|
| 挪威云杉、欧洲赤松 | tevy 的 [Snowy Norway Spruce](https://tevy.dev/models/snowy-spruce) 和 [Snowy Scots Pine](https://tevy.dev/models/snowy-pine)。部分云杉复用树干、树皮和针叶贴图，枝叶排布与积雪由程序生成 |
| 近景木栏杆和铁箍 | Mint 的 [Wooden Post and Rail Fence](https://mint.gg/free-3d-models/wooden-post-and-rail-fence) |
| 木栏杆表面 | [Weathered Planks](https://polyhaven.com/a/weathered_planks) · Poly Haven，Dimitrios Savva 摄影，Dario Barresi 处理 |
| 木墙、百叶窗、梁柱 | [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) · Poly Haven |
| 门窗与扶手 | [Wood Table 001](https://polyhaven.com/a/wood_table_001) · Poly Haven |
| 石墙、烟囱与地基 | [Stone Brick Wall 001](https://polyhaven.com/a/stone_brick_wall_001) · Poly Haven |
| 灰泥与积雪 | [Rough Plaster 03](https://polyhaven.com/a/rough_plaster_03) 和 [Snow 02](https://polyhaven.com/a/snow_02) · Poly Haven |

## 村庄道具

以下十件模型由 [Poly Haven](https://polyhaven.com/license) 提供，采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。模型经过减面和纹理合并。盖布车辆的下摆、织带与车顶积雪另行补建。

| 用途 | 模型 | 作者 |
|---|---|---|
| 盖布过冬的车 | [Covered Car](https://polyhaven.com/a/covered_car) | MP |
| 扫帚 | [Wooden Broom](https://polyhaven.com/a/wooden_broom) | Balen |
| 梯子 | [Wooden Ladder](https://polyhaven.com/a/wooden_ladder) | Miroslav Turura |
| 斧 | [Wooden Axe 02](https://polyhaven.com/a/wooden_axe_02) | Ulan Cabanilla |
| 木桶 | [Wooden Bucket 01](https://polyhaven.com/a/wooden_bucket_01) | James Ray Cock |
| 花箱 | [Planter Box 01](https://polyhaven.com/a/planter_box_01) | James Ray Cock |
| 店门口的桌椅 | [Outdoor Table Chair Set 01](https://polyhaven.com/a/outdoor_table_chair_set_01) | James Ray Cock |
| 黑板 | [Standing Chalkboard 01](https://polyhaven.com/a/standing_chalkboard_01) | ParzivalCG |
| 河石 | [Namaqualand Boulder 05](https://polyhaven.com/a/namaqualand_boulder_05) | Jenelle van Heerden、Dario Barresi |
| 河石 | [Boulder 01](https://polyhaven.com/a/boulder_01) | Rico Cilliers |

雪道上的弯杆、雪沫和绕杆路线由程序生成。十二根绕杆旗的位置、路牌文字与店铺招牌为场景创作，实际地点和路线可能不同。
