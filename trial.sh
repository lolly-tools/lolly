#!/bin/bash
# trial.sh <stub> <mode> <minutes>
stub=$1; mode=$2; end=$(( $(date +%s) + $3*60 )); out=$(mktemp -d)
one() { n=$1; log=$out/run.$n
  if [ "$mode" = load ]; then setsid node --import ./tests/$stub --test-name-pattern=zzznothing tests/webgpu-product-ios-qualification.test.ts > $log 2>&1 & limit=60
  else setsid node --import ./tests/$stub --test tests/webgpu-android.test.ts tests/webgpu-native-qualification.test.ts tests/webgpu-product-ios-qualification.test.ts tests/webgpu-product-qualification.test.ts tests/webgpu-qualification.test.ts tests/webp-anim.test.ts > $log 2>&1 & limit=240; fi
  p=$!; s=$(date +%s)
  while kill -0 $p 2>/dev/null; do sleep 0.3
    if [ $(( $(date +%s) - s )) -gt $limit ]; then
      echo "HUNG" >> $out/result.txt
      { echo "=== HUNG run $n"; tail -5 $log; for q in $(pgrep -g $p) ; do echo "--- pid $q $(tr '\0' ' ' < /proc/$q/cmdline | cut -c1-200)"
        for t in /proc/$q/task/*; do echo "$(cat $t/comm) $(sudo cat $t/wchan) $(awk '{print $3}' $t/stat)"; done
        sudo timeout 60 gdb -p $q -batch -ex 'thread apply all bt 14' 2>/dev/null | grep -E '^(Thread|#)' | cut -c1-170 | head -150; done; } >> $out/hung.txt
      kill -9 -- -$p; break; fi
  done
  wait $p; r=$?; echo "exit $r" >> $out/result.txt; [ $r = 0 ] || [ -s $out/firstfail.txt ] || cp $log $out/firstfail.txt; : > $log; }
par=4; [ "$mode" = real ] && par=1
for w in $(seq $par); do ( i=0; while [ $(date +%s) -lt $end ]; do i=$((i+1)); one $w-$i; done ) & done; wait
echo "SUMMARY $stub $mode"; sort $out/result.txt | uniq -c; head -c 60000 $out/hung.txt 2>/dev/null; grep -vE '^✔' $out/firstfail.txt 2>/dev/null | tail -40; true
