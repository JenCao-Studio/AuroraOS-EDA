# 04 - PCB 叠层与制造

## 1. 板级参数（取自导出的 `PCB_Info`）

| 项目 | 值 |
| --- | --- |
| 外形 | **96.0 × 96.0 mm**（3779.5 mil）圆角正方形，R4 mm；4× M2.5 接地安装孔 `(±42, ±42) mm` |
| 层数 | **6 层铜**（总计 26 个图层定义） |
| 元件 | 259（顶层 21 / 底层 238），84 种物料 |
| 焊盘 | 1062（顶面 SMD 89 / 底面 SMD 954 / 金属化孔 19） |
| 网络 | **204，未布线 0** |
| 过孔 | 1374（全部通孔，12/20 mil） |
| 铺铜区域 | 5（`GND` ×3 / `3V3_SYS` / `3V3_RF`） |
| 导线总长 | 390,439 mil |

## 2. 叠层

| 层 | 名称 | 用途 |
| --- | --- | --- |
| L1 Top | 信号 + `GND` 铺铜 | 屏、按键、麦克风、灯环、环境光、蜂鸣器等正面器件 |
| L2 `Inner1`（图层 15） | **`GND` 完整参考平面** | 仅在 `U1` 右侧拥挤处有少量 3–6 mm 短桥，远离 RF / USB / 以太网 |
| L3 `Inner2`（图层 16） | `3V3_SYS` 平面 + 内层信号 | |
| L4 `Inner3`（图层 17） | `3V3_RF` 平面 + 内层信号 | |
| L5 `Inner4`（图层 18） | 信号 | |
| L6 Bottom | 信号 + `GND` 铺铜 | 全部核心芯片 |

推荐嘉立创叠层：**`JLC06161H-3313`**，1.6 mm。

## 3. 验证结果

| 检查 | 结果 |
| --- | --- |
| `pcb_Drc.check(strict)` | **`true`**（`drcSummary: []`，0 间距 / 0 连接 / 0 网表错误） |
| 飞线 | 0 |
| 规则 | 使用嘉立创 EDA 默认严格规则（线间 ≥ 4.02 mil、线到焊盘/过孔 ≥ 6 mil、孔到孔 ≥ 11.8 mil、最小线宽 5 mil、过孔 12/20 mil），**未放宽任何规则** |

> 注意：默认规则集名称为 `JLCPCB Capability (Two Layers Board)`，即以 2 层板规则作为更保守的上限校验；6 层板实际工艺能力（`≈3.5 mil`）余量更大。**下单前请在嘉立创下单页再做一次 DFM 检查。**

## 4. 嘉立创 6 层免费券下单参数

| 选项 | 取值 |
| --- | --- |
| 板子层数 | **6 层** |
| 尺寸 | 96 × 96 mm（≤ 100 × 100 mm） |
| 板厚 | 1.6 mm |
| 叠层 | `JLC06161H-3313` |
| 阻焊颜色 | **绿色**（优惠券条件：之前订单提示"没有满足绿油"） |
| 表面处理 | 沉金（ENIG） |
| 盘中孔 | 本设计未使用盘中孔 |

## 5. 生产文件

| 文件 | 用途 |
| --- | --- |
| `manufacturing/Gerber_auroraos-all_6L_V1.0.zip` | 6 层 Gerber + 钻孔 |
| `manufacturing/BOM_auroraos-all_V1.0.xlsx` / `.csv` | SMT BOM（84 种物料，259 个元件） |
| `manufacturing/PickAndPlace_auroraos-all_V1.0.xlsx` / `.csv` | 坐标文件（mm） |
| `manufacturing/Netlist_auroraos-all_V1.0.enet` | 与原理图一致的网表 |
| `manufacturing/PCB_auroraos-all_V1.0.pdf` | PCB 各层 PDF |
| `manufacturing/Schematic_auroraos-all_V1.0.pdf` | 6 页原理图 PDF |
| `manufacturing/Model3D_auroraos-all_V1.0.step.zip` | 3D STEP（装配体，仅含已绑定 STEP 模型的元件） |
| `manufacturing/InteractiveBOM_auroraos-all_V1.0.html.zip` | 交互式 BOM（解压后 168 MB） |

## 6. 贴装与结构提示

- 238 个元件在**底层**：SMT 需**双面贴片**（顶层 21 件，含屏 FPC 座、按键、麦克风、灯环）。
- `J9`/`J10` FPC 座、`J8` 10P 网口座、`A1251WR-S-10P` 为超薄件，装壳前确认整机厚度。
- `ESP32_ANT_KEEPOUT`（图层 12）区域内无铜、无过孔，外壳不要用金属件覆盖该区域。
- `IPEX-1` 内针座 `AE1`/`AE2` 需接对应 Sub-GHz / 13.56 MHz 天线。
