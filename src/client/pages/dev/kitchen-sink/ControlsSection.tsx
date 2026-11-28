import { useState } from 'react';
import { MamIcon } from '@client/components/brand/MamIcon';
import { Button } from '@client/components/ui/button';
import { Card, CardBand } from '@client/components/ui/card';
import { Chip } from '@client/components/ui/chip';
import { Icon } from '@client/components/ui/icon';
import { Checkbox, Input, Select } from '@client/components/ui/input';
import { Label } from '@client/components/ui/label';
import { Stepper } from '@client/components/ui/stepper';
import { Switch } from '@client/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@client/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@client/components/ui/tabs';
import { KitchenSection, Specimen } from './Section';

const MAX_PORTIONS = 10;
const SAMPLE_ROWS = [
  { dish: 'Thịt rang cháy cạnh', portions: 12, price: '40.000đ' },
  { dish: 'Cá kho riềng', portions: 3, price: '45.000đ' },
  { dish: 'Gà rang gừng', portions: 8, price: '42.000đ' },
] as const;

function ButtonSamples() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Specimen label="Button · primary son">
        <div className="flex flex-wrap items-center gap-3.5">
          <Button size="lg">
            Đặt cơm thôi!
            <Icon name="arrowRight" strokeWidth={2.6} className="size-[22px]" />
          </Button>
          <Button>Hủy đơn</Button>
          <Button size="sm">Đi thanh toán</Button>
        </div>
      </Specimen>
      <Specimen label="Button · ink (bóng xanh núi)">
        <div className="flex flex-wrap items-center gap-3.5">
          <Button variant="ink" size="pill" aria-label="Chọn Thịt rang cháy cạnh" className="pl-3">
            <Icon name="plus" strokeWidth={2.6} className="size-[18px]" />
            Chọn
          </Button>
          <Button variant="ink" size="pill" aria-label="Chọn Gà rang gừng" className="w-11 px-0">
            <Icon name="plus" strokeWidth={2.6} />
          </Button>
        </div>
      </Specimen>
      <Specimen label="Button · outline">
        <div className="flex flex-wrap items-center gap-3.5">
          <Button variant="outline" size="lg">
            Về mâm hôm nay
          </Button>
          <Button variant="outline">Giữ đơn</Button>
          <Button variant="outline" size="pill">
            Đăng nhập
          </Button>
        </div>
      </Specimen>
      <Specimen label="Button · soft, text">
        <div className="flex flex-wrap items-center gap-3.5">
          <Button variant="soft" size="sm">
            Lưu
          </Button>
          <Button variant="text">Hoàn tác</Button>
        </div>
      </Specimen>
      <Specimen label="Button · bị khoá">
        <div className="flex flex-wrap items-center gap-3.5">
          <Button size="lg" disabled>
            Đã chốt mâm, hẹn mai nhé!
          </Button>
          <Button variant="ink" size="pill" disabled className="text-sm font-bold">
            Hết rồi
          </Button>
        </div>
      </Specimen>
      <Specimen label="Button · đang xử lý">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button size="lg" isBusy busyLabel="Đang dọn mâm…">
            Đặt cơm thôi!
          </Button>
          <Button variant="ink" size="pill" isBusy busyLabel="Đang thêm">
            Chọn
          </Button>
          <Button size="sm" isBusy busyLabel="Đang hủy…">
            Hủy đơn
          </Button>
          <Button variant="soft" size="sm" isBusy busyLabel="Đang lưu…">
            Lưu
          </Button>
        </div>
      </Specimen>
    </div>
  );
}

function ChipAndStepperSamples() {
  const [portions, setPortions] = useState(2);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Specimen label="Chip">
        <div className="flex flex-wrap items-center gap-3">
          <Chip icon={<Icon name="undo" strokeWidth={2.2} className="size-[18px] text-nui" />}>
            Đổi ý thì hủy trước 10 giờ
          </Chip>
          <Chip
            tone="special"
            icon={<Icon name="star" strokeWidth={1.8} className="size-[15px] fill-lua text-ink" />}
          >
            Đặc sản Ninh Bình
          </Chip>
          <Chip tone="lua">Còn 3 suất · nhanh tay nhé!</Chip>
          <Chip tone="lua" size="sm">
            Còn 3 suất
          </Chip>
          <Chip tone="nui">3/10 suất</Chip>
          <span className="rounded-lg bg-nui p-2">
            <Chip tone="plain">3/10 suất</Chip>
          </span>
        </div>
      </Specimen>
      <Specimen label="Stepper · bấm thử, tối đa 10 suất">
        <div className="flex flex-wrap items-center gap-4">
          <Stepper
            value={portions}
            onChange={setPortions}
            itemName="Gà rang gừng"
            max={MAX_PORTIONS}
          />
          <span className="font-hand text-xl text-son-dark">x{portions}</span>
        </div>
      </Specimen>
    </div>
  );
}

function CardSamples() {
  return (
    <Specimen label="Card · card, panel (có dải tiêu đề), tile">
      <div className="grid items-start gap-6 pr-2 pb-2 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-[18px]">
          <h3 className="m-0 font-display text-[23px] leading-[1.15] font-bold">Cá kho riềng</h3>
          <p className="mt-3 mb-0 text-[19px] font-extrabold text-son tabular-nums">45.000đ</p>
        </Card>
        <Card variant="panel">
          <CardBand className="px-5 py-4 text-[26px]">
            <span className="flex items-center gap-2.5">
              <MamIcon />
              Mâm của bạn
            </span>
            <Chip tone="plain">3/10 suất</Chip>
          </CardBand>
          <p className="m-0 px-[22px] py-4 text-[13.5px] leading-[1.55] text-ink-muted">
            Quét QR trong 15 phút nhé. Đổi ý thì hủy trước 10 giờ, tiền về lại tài khoản của bạn.
          </p>
        </Card>
        <Card variant="tile" className="flex items-center justify-between gap-3 p-3">
          <span className="flex flex-col leading-tight">
            <span className="font-display text-lg font-bold">Nem rán</span>
            <span className="text-[15.5px] font-extrabold text-son tabular-nums">40.000đ</span>
          </span>
          <Chip tone="lua" size="sm">
            Còn 3 suất
          </Chip>
        </Card>
      </div>
    </Specimen>
  );
}

function FormSamples() {
  const [isShopOpen, setIsShopOpen] = useState(true);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <Specimen label="Input, Select, Checkbox">
        <div className="flex flex-col gap-2.5 rounded-5xl border-[2.5px] border-ink bg-paper-raised p-[18px]">
          <div className="flex flex-col gap-1">
            <Label htmlFor="ks-bank">Ngân hàng</Label>
            <Select id="ks-bank" defaultValue="">
              <option value="">Chọn ngân hàng</option>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ks-account">Số tài khoản</Label>
            <Input id="ks-account" inputMode="numeric" placeholder="VD: 0123456789" />
          </div>
          <label
            htmlFor="ks-remember"
            className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold"
          >
            <Checkbox id="ks-remember" defaultChecked />
            Lưu cho lần sau
          </label>
        </div>
      </Specimen>
      <Specimen label="Input · nhãn viết tay, bị khoá, báo lỗi">
        <div className="flex flex-col gap-2.5 rounded-5xl border-[2.5px] border-ink bg-paper-raised p-[18px]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ks-note" variant="hand">
              Ghi chú (đặt hộ ai?)
            </Label>
            <Input id="ks-note" placeholder="VD: 1 suất gà đặt hộ chị Hà" className="h-[46px]" />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ks-holder">Tên chủ tài khoản</Label>
            <Input id="ks-holder" placeholder="VIẾT HOA, KHÔNG DẤU" disabled />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ks-invalid">Số tài khoản</Label>
            <Input id="ks-invalid" defaultValue="0123" aria-invalid="true" />
          </div>
        </div>
      </Specimen>
      <Specimen label="Switch, Tabs">
        <div className="flex flex-col gap-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-bold">
            <Switch checked={isShopOpen} onCheckedChange={setIsShopOpen} />
            Quán mở/nghỉ
          </label>
          <Tabs defaultValue="menu">
            <TabsList>
              <TabsTrigger value="menu">Mâm hôm nay</TabsTrigger>
              <TabsTrigger value="orders">Đơn của tôi</TabsTrigger>
            </TabsList>
            <TabsContent value="menu" className="text-ink-soft">
              Mâm cơm hôm nay
            </TabsContent>
            <TabsContent value="orders" className="text-ink-soft">
              Đơn của tôi
            </TabsContent>
          </Tabs>
        </div>
      </Specimen>
    </div>
  );
}

function TableSample() {
  return (
    <Specimen label="Table">
      <div className="max-w-[640px] pr-1 pb-1">
        <Table label="Bảng mẫu: số suất theo món">
          <TableHeader>
            <TableRow>
              <TableHead>Món</TableHead>
              <TableHead className="text-right">Suất</TableHead>
              <TableHead className="text-right">Giá</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SAMPLE_ROWS.map((row) => (
              <TableRow key={row.dish}>
                <TableCell className="font-semibold">{row.dish}</TableCell>
                <TableCell className="text-right tabular-nums">{row.portions}</TableCell>
                <TableCell className="text-right font-bold text-son tabular-nums">
                  {row.price}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Specimen>
  );
}

export function ControlsSection() {
  return (
    <KitchenSection id="controls" title="Thành phần cơ bản" reference="NinhBinh, ThongBao">
      <ButtonSamples />
      <ChipAndStepperSamples />
      <CardSamples />
      <FormSamples />
      <TableSample />
    </KitchenSection>
  );
}
