# Build: finch build --platform linux/amd64 -t tilefit-sim lambda/
FROM --platform=linux/amd64 public.ecr.aws/lambda/python:3.12

ENV NEURON_PLATFORM_TARGET_OVERRIDE=trn2 \
    NEURON_LOGICAL_NC_CONFIG=1 \
    NKI_PRECISE_FP=1

COPY requirements.txt ${LAMBDA_TASK_ROOT}/
RUN pip install --no-cache-dir -r requirements.txt

COPY kernel.py test_kernel.py record_results.py ${LAMBDA_TASK_ROOT}/

# P1: run the tests directly. handler.py arrives in P3.
ENTRYPOINT ["python"]
CMD ["test_kernel.py"]
